import React, { useCallback, useEffect, useState } from "react";
import {
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { eq, desc } from "drizzle-orm";
import { useAuth } from "@/lib/auth/context";
import { db } from "@/lib/db";
import { emailLogs, sales } from "@/lib/db/schema";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Colors } from "@/constants/colors";
import { fetchAllBusinessEmails } from "@/lib/gmail";
import { classifyEmail, parseEmail } from "@/lib/email-parser";
import { getHeader } from "@/lib/gmail";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function formatDate() {
  return new Date().toLocaleDateString("en-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

interface Stats {
  todaySales: number;
  todayEmailsProcessed: number;
  pendingEmails: number;
  totalRevenue: number;
}

export default function DashboardScreen() {
  const { userInfo, accessToken, signOut } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<Stats>({
    todaySales: 0,
    todayEmailsProcessed: 0,
    pendingEmails: 0,
    totalRevenue: 0,
  });
  const [recentEmails, setRecentEmails] = useState<typeof emailLogs.$inferSelect[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [scanning, setScanning] = useState(false);

  const loadStats = useCallback(async () => {
    const today = new Date().toISOString().split("T")[0];
    const allEmails = await db.select().from(emailLogs).orderBy(desc(emailLogs.id)).limit(5);
    const pending = allEmails.filter((e) => !e.userConfirmed).length;
    const processed = allEmails.filter(
      (e) => e.processed && e.receivedDate.startsWith(today)
    ).length;

    const todaySalesRows = await db
      .select()
      .from(sales)
      .where(eq(sales.saleDate, today));
    const todayRevenue = todaySalesRows.reduce((s, r) => s + r.finalPrice, 0);

    const allSales = await db.select().from(sales);
    const totalRev = allSales.reduce((s, r) => s + r.finalPrice, 0);

    setStats({
      todaySales: todaySalesRows.length,
      todayEmailsProcessed: processed,
      pendingEmails: pending,
      totalRevenue: totalRev,
    });
    setRecentEmails(allEmails);
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  }, [loadStats]);

  const scanEmails = useCallback(async () => {
    if (!accessToken || scanning) return;
    setScanning(true);
    try {
      const messages = await fetchAllBusinessEmails(accessToken, 10);
      for (const msg of messages) {
        const existingRows = await db
          .select()
          .from(emailLogs)
          .where(eq(emailLogs.emailId, msg.id));
        if (existingRows.length > 0) continue;

        const emailType = classifyEmail(msg);
        if (emailType === "unknown") continue;

        const parsed = parseEmail(msg);
        const now = new Date().toISOString();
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
      }
      await loadStats();
    } catch (err) {
      console.error("Email scan error:", err);
    } finally {
      setScanning(false);
    }
  }, [accessToken, scanning, loadStats]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>
              {greeting()}, {userInfo?.name?.split(" ")[0] ?? "Denzel"} 👋
            </Text>
            <Text style={styles.date}>{formatDate()}</Text>
          </View>
          <TouchableOpacity onPress={signOut} style={styles.avatarBtn}>
            <Ionicons name="person-circle" size={38} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <StatCard
            label="Today's Sales"
            value={`€${stats.totalRevenue.toFixed(2)}`}
            icon="trending-up"
            color={Colors.success}
            bg={Colors.successLight}
          />
          <StatCard
            label="Pending Reviews"
            value={String(stats.pendingEmails)}
            icon="mail-unread"
            color="#2563EB"
            bg="#DBEAFE"
          />
          <StatCard
            label="Orders Today"
            value={String(stats.todaySales)}
            icon="cart"
            color={Colors.primary}
            bg={Colors.woodLight}
          />
          <StatCard
            label="Processed"
            value={String(stats.todayEmailsProcessed)}
            icon="checkmark-circle"
            color={Colors.warning}
            bg={Colors.warningLight}
          />
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsRow}>
            <QuickAction
              icon="mail-outline"
              label={scanning ? "Scanning..." : "Scan Emails"}
              onPress={scanEmails}
              color={Colors.primary}
            />
            <QuickAction
              icon="cube-outline"
              label="Inventory"
              onPress={() => router.push("/(tabs)/inventory")}
              color="#7C3AED"
            />
            <QuickAction
              icon="calculator-outline"
              label="Calculator"
              onPress={() => router.push("/(tabs)/calculator")}
              color="#059669"
            />
            <QuickAction
              icon="trending-up-outline"
              label="Sales"
              onPress={() => router.push("/(tabs)/sales")}
              color="#D97706"
            />
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Email Activity</Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/emails")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>

          {recentEmails.length === 0 ? (
            <Card style={styles.emptyCard}>
              <View style={styles.emptyContent}>
                <Ionicons name="mail-outline" size={32} color={Colors.secondary} />
                <Text style={styles.emptyText}>No emails scanned yet</Text>
                <Text style={styles.emptySubtext}>
                  Tap "Scan Emails" to check your inbox
                </Text>
              </View>
            </Card>
          ) : (
            recentEmails.map((email) => (
              <EmailActivityRow key={email.id} email={email} />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
  bg,
}: {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
}) {
  return (
    <Card style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Card>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color: string;
}) {
  return (
    <TouchableOpacity style={styles.quickAction} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.quickActionIcon, { backgroundColor: color + "18" }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <Text style={styles.quickActionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function EmailActivityRow({
  email,
}: {
  email: typeof emailLogs.$inferSelect;
}) {
  const typeLabel: Record<string, string> = {
    invoice: "Invoice",
    wix_order: "Wix Order",
    sumup_receipt: "SumUp",
    unknown: "Email",
  };
  const typeVariant: Record<string, "wood" | "success" | "info" | "default"> = {
    invoice: "wood",
    wix_order: "success",
    sumup_receipt: "info",
    unknown: "default",
  };

  return (
    <Card style={styles.emailRow}>
      <View style={styles.emailRowContent}>
        <View style={styles.emailRowLeft}>
          <Badge
            label={typeLabel[email.emailType] ?? "Email"}
            variant={typeVariant[email.emailType] ?? "default"}
          />
          <Text style={styles.emailSubject} numberOfLines={1}>
            {email.subject}
          </Text>
          <Text style={styles.emailSender} numberOfLines={1}>
            {email.sender}
          </Text>
        </View>
        <View style={styles.emailRowRight}>
          {email.userConfirmed ? (
            <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
          ) : (
            <View style={styles.pendingDot} />
          )}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 20, paddingBottom: 32 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  greeting: { fontSize: 22, fontWeight: "800", color: Colors.text },
  date: { fontSize: 14, color: Colors.textSecondary, marginTop: 2 },
  avatarBtn: { padding: 4 },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    minWidth: "45%",
    gap: 8,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 22, fontWeight: "800", color: Colors.text },
  statLabel: { fontSize: 12, color: Colors.textSecondary, fontWeight: "500" },
  section: { marginBottom: 28 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.text,
    marginBottom: 12,
  },
  seeAll: { fontSize: 14, color: Colors.primary, fontWeight: "600" },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  quickAction: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textSecondary,
    textAlign: "center",
  },
  emptyCard: { alignItems: "center", padding: 32 },
  emptyContent: { alignItems: "center", gap: 8 },
  emptyText: { fontSize: 15, fontWeight: "600", color: Colors.text },
  emptySubtext: { fontSize: 13, color: Colors.textSecondary, textAlign: "center" },
  emailRow: { marginBottom: 10 },
  emailRowContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  emailRowLeft: { flex: 1, gap: 4 },
  emailRowRight: { marginLeft: 12 },
  emailSubject: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.text,
  },
  emailSender: { fontSize: 12, color: Colors.textSecondary },
  pendingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.warning,
  },
});
