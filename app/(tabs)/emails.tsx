import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { eq, desc } from "drizzle-orm";
import { useAuth } from "@/lib/auth/context";
import { db } from "@/lib/db";
import { emailLogs, sales, materials } from "@/lib/db/schema";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Colors } from "@/constants/colors";
import { fetchAllBusinessEmails, getHeader } from "@/lib/gmail";
import { classifyEmail, parseEmail, ParsedWixOrder, ParsedSumUpReceipt, ParsedInvoice } from "@/lib/email-parser";
import { appendSaleToSheet } from "@/lib/sheets";

type FilterType = "all" | "invoice" | "wix_order" | "sumup_receipt";

export default function EmailsScreen() {
  const { accessToken } = useAuth();
  const [emails, setEmails] = useState<typeof emailLogs.$inferSelect[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [scanning, setScanning] = useState(false);

  const loadEmails = useCallback(async () => {
    const rows = await db
      .select()
      .from(emailLogs)
      .orderBy(desc(emailLogs.id))
      .limit(50);
    setEmails(rows);
  }, []);

  useEffect(() => {
    loadEmails();
  }, [loadEmails]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadEmails();
    setRefreshing(false);
  }, [loadEmails]);

  const scanEmails = useCallback(async () => {
    if (!accessToken || scanning) return;
    setScanning(true);
    try {
      const messages = await fetchAllBusinessEmails(accessToken, 15);
      let added = 0;
      for (const msg of messages) {
        const existing = await db
          .select()
          .from(emailLogs)
          .where(eq(emailLogs.emailId, msg.id));
        if (existing.length > 0) continue;

        const emailType = classifyEmail(msg);
        if (emailType === "unknown") continue;

        const parsed = parseEmail(msg);
        await db.insert(emailLogs).values({
          emailId: msg.id,
          sender: getHeader(msg, "from"),
          subject: getHeader(msg, "subject"),
          receivedDate: new Date(parseInt(msg.internalDate)).toISOString(),
          emailType,
          extractedData: JSON.stringify(parsed),
          processed: false,
          userConfirmed: false,
        });
        added++;
      }
      await loadEmails();
      Alert.alert("Scan Complete", `Found ${added} new email(s).`);
    } catch (err: any) {
      Alert.alert("Scan Error", err.message ?? "Failed to scan emails.");
    } finally {
      setScanning(false);
    }
  }, [accessToken, scanning, loadEmails]);

  const confirmEmail = useCallback(
    async (email: typeof emailLogs.$inferSelect) => {
      const parsed = JSON.parse(email.extractedData);
      const now = new Date().toISOString();
      const today = now.split("T")[0];

      try {
        if (email.emailType === "wix_order") {
          const data = parsed as ParsedWixOrder;
          await db.insert(sales).values({
            productName: data.productName || "Wix Order",
            quantitySold: data.quantity || 1,
            finalPrice: data.totalPrice || 0,
            saleDate: today,
            source: "wix",
            emailId: email.emailId,
            lastUpdated: now,
          });
          if (accessToken) {
            await appendSaleToSheet(
              accessToken,
              data.productName || "Wix Order",
              data.quantity || 1,
              data.totalPrice || 0,
              today
            );
          }
        } else if (email.emailType === "sumup_receipt") {
          const data = parsed as ParsedSumUpReceipt;
          await db.insert(sales).values({
            productName: data.description || "SumUp Sale",
            quantitySold: 1,
            finalPrice: data.amount || 0,
            saleDate: today,
            source: "sumup",
            emailId: email.emailId,
            lastUpdated: now,
          });
          if (accessToken) {
            await appendSaleToSheet(
              accessToken,
              data.description || "SumUp Sale",
              1,
              data.amount || 0,
              today
            );
          }
        }

        await db
          .update(emailLogs)
          .set({ userConfirmed: true, processed: true, processedDate: now })
          .where(eq(emailLogs.id, email.id));
        await loadEmails();
        Alert.alert("Confirmed", "Data has been saved and synced to Google Sheets.");
      } catch (err: any) {
        Alert.alert("Error", err.message ?? "Failed to confirm email.");
      }
    },
    [accessToken, loadEmails]
  );

  const rejectEmail = useCallback(
    async (email: typeof emailLogs.$inferSelect) => {
      await db
        .update(emailLogs)
        .set({ processed: true, processedDate: new Date().toISOString() })
        .where(eq(emailLogs.id, email.id));
      await loadEmails();
    },
    [loadEmails]
  );

  const filtered =
    filter === "all" ? emails : emails.filter((e) => e.emailType === filter);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Email Activity</Text>
        <Button
          title={scanning ? "Scanning..." : "Scan"}
          onPress={scanEmails}
          loading={scanning}
          size="sm"
          icon={<Ionicons name="refresh-outline" size={16} color="#fff" />}
        />
      </View>

      {/* Filter Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {(["all", "invoice", "wix_order", "sumup_receipt"] as FilterType[]).map(
          (f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterTab, filter === f && styles.filterTabActive]}
              onPress={() => setFilter(f)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  filter === f && styles.filterTabTextActive,
                ]}
              >
                {f === "all"
                  ? "All"
                  : f === "invoice"
                  ? "Invoices"
                  : f === "wix_order"
                  ? "Wix Orders"
                  : "SumUp"}
              </Text>
            </TouchableOpacity>
          )
        )}
      </ScrollView>

      {/* Email List */}
      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon="mail-outline"
            title="No emails found"
            subtitle="Tap Scan to check your Gmail inbox for invoices and orders."
          />
        ) : (
          filtered.map((email) => (
            <EmailCard
              key={email.id}
              email={email}
              onConfirm={() => confirmEmail(email)}
              onReject={() => rejectEmail(email)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function EmailCard({
  email,
  onConfirm,
  onReject,
}: {
  email: typeof emailLogs.$inferSelect;
  onConfirm: () => void;
  onReject: () => void;
}) {
  const typeLabel: Record<string, string> = {
    invoice: "Invoice",
    wix_order: "Wix Order",
    sumup_receipt: "SumUp Receipt",
  };
  const typeVariant: Record<string, "wood" | "success" | "info"> = {
    invoice: "wood",
    wix_order: "success",
    sumup_receipt: "info",
  };

  const parsed = (() => {
    try {
      return JSON.parse(email.extractedData);
    } catch {
      return {};
    }
  })();

  const receivedDate = new Date(email.receivedDate).toLocaleDateString("en-DE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <Card style={styles.emailCard}>
      {/* Top row */}
      <View style={styles.emailTop}>
        <Badge
          label={typeLabel[email.emailType] ?? "Email"}
          variant={typeVariant[email.emailType] ?? "default"}
        />
        <Text style={styles.emailDate}>{receivedDate}</Text>
      </View>

      <Text style={styles.emailSubject} numberOfLines={2}>
        {email.subject}
      </Text>
      <Text style={styles.emailSender} numberOfLines={1}>
        {email.sender}
      </Text>

      {/* Extracted data summary */}
      <View style={styles.extractedBox}>
        <Text style={styles.extractedTitle}>Extracted Data</Text>
        <ExtractedDataView type={email.emailType} data={parsed} />
      </View>

      {/* Actions */}
      {!email.userConfirmed && !email.processed && (
        <View style={styles.emailActions}>
          <View style={styles.actionBtn}>
            <Button
              title="Confirm & Save"
              onPress={onConfirm}
              size="sm"
              icon={<Ionicons name="checkmark" size={14} color="#fff" />}
            />
          </View>
          <TouchableOpacity style={styles.rejectBtn} onPress={onReject}>
            <Ionicons name="close" size={16} color={Colors.danger} />
            <Text style={styles.rejectText}>Reject</Text>
          </TouchableOpacity>
        </View>
      )}

      {email.userConfirmed && (
        <View style={styles.confirmedRow}>
          <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
          <Text style={styles.confirmedText}>Confirmed & synced to Sheets</Text>
        </View>
      )}
    </Card>
  );
}

function ExtractedDataView({ type, data }: { type: string; data: any }) {
  const rows: Array<{ label: string; value: string }> = [];

  if (type === "wix_order") {
    if (data.orderNumber) rows.push({ label: "Order #", value: data.orderNumber });
    if (data.productName) rows.push({ label: "Product", value: data.productName });
    if (data.quantity) rows.push({ label: "Qty", value: String(data.quantity) });
    if (data.totalPrice) rows.push({ label: "Total", value: `€${data.totalPrice.toFixed(2)}` });
  } else if (type === "sumup_receipt") {
    if (data.transactionId) rows.push({ label: "ID", value: data.transactionId });
    if (data.description) rows.push({ label: "Item", value: data.description });
    if (data.amount) rows.push({ label: "Amount", value: `€${data.amount.toFixed(2)}` });
  } else if (type === "invoice") {
    if (data.supplierName) rows.push({ label: "Supplier", value: data.supplierName });
    if (data.invoiceNumber) rows.push({ label: "Invoice #", value: data.invoiceNumber });
    if (data.materialName) rows.push({ label: "Material", value: data.materialName });
    if (data.totalCost) rows.push({ label: "Total", value: `€${data.totalCost.toFixed(2)}` });
  }

  if (rows.length === 0) {
    return (
      <Text style={styles.noData}>No structured data extracted — review manually.</Text>
    );
  }

  return (
    <View style={styles.dataRows}>
      {rows.map((r) => (
        <View key={r.label} style={styles.dataRow}>
          <Text style={styles.dataLabel}>{r.label}</Text>
          <Text style={styles.dataValue}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: { fontSize: 24, fontWeight: "800", color: Colors.text },
  filterScroll: { flexGrow: 0 },
  filterRow: {
    paddingHorizontal: 20,
    gap: 8,
    paddingBottom: 12,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.borderLight,
  },
  filterTabActive: { backgroundColor: Colors.primary },
  filterTabText: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  filterTabTextActive: { color: "#fff" },
  list: { padding: 20, gap: 12, paddingBottom: 32 },
  emailCard: { gap: 10 },
  emailTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  emailDate: { fontSize: 12, color: Colors.textMuted },
  emailSubject: { fontSize: 15, fontWeight: "700", color: Colors.text },
  emailSender: { fontSize: 13, color: Colors.textSecondary },
  extractedBox: {
    backgroundColor: Colors.borderLight,
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  extractedTitle: { fontSize: 12, fontWeight: "700", color: Colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5 },
  dataRows: { gap: 4 },
  dataRow: { flexDirection: "row", justifyContent: "space-between" },
  dataLabel: { fontSize: 13, color: Colors.textSecondary },
  dataValue: { fontSize: 13, fontWeight: "600", color: Colors.text },
  noData: { fontSize: 13, color: Colors.textMuted, fontStyle: "italic" },
  emailActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
  },
  actionBtn: { flex: 1 },
  rejectBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rejectText: { fontSize: 14, fontWeight: "600", color: Colors.danger },
  confirmedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  confirmedText: { fontSize: 13, color: Colors.success, fontWeight: "500" },
});
