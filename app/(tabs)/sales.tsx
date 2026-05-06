import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { desc } from "drizzle-orm";
import { useAuth } from "@/lib/auth/context";
import { db } from "@/lib/db";
import { sales } from "@/lib/db/schema";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Colors } from "@/constants/colors";
import { getSalesFromSheet, appendSaleToSheet } from "@/lib/sheets";

type Sale = typeof sales.$inferSelect;

type DateFilter = "today" | "week" | "month" | "all";

function filterLabel(f: DateFilter) {
  return { today: "Today", week: "This Week", month: "This Month", all: "All Time" }[f];
}

export default function SalesScreen() {
  const { accessToken } = useAuth();
  const [salesData, setSalesData] = useState<Sale[]>([]);
  const [filter, setFilter] = useState<DateFilter>("week");
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newSale, setNewSale] = useState({
    productName: "",
    qty: "1",
    price: "",
    source: "manual" as "manual" | "wix" | "sumup",
  });

  const loadSales = useCallback(async () => {
    const rows = await db.select().from(sales).orderBy(desc(sales.saleDate));
    setSalesData(rows);
  }, []);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSales();
    setRefreshing(false);
  }, [loadSales]);

  const syncFromSheets = useCallback(async () => {
    if (!accessToken) return;
    setSyncing(true);
    try {
      const sheetSales = await getSalesFromSheet(accessToken);
      const now = new Date().toISOString();
      for (const s of sheetSales) {
        if (!s.productName) continue;
        await db.insert(sales).values({
          productName: s.productName,
          quantitySold: s.qtySold || 1,
          finalPrice: s.finalPrice || 0,
          saleDate: s.date || now.split("T")[0],
          source: "wix",
          lastUpdated: now,
        });
      }
      await loadSales();
      Alert.alert("Synced", `${sheetSales.length} sales loaded from Google Sheets.`);
    } catch (err: any) {
      Alert.alert("Sync Error", err.message ?? "Failed to sync from Sheets.");
    } finally {
      setSyncing(false);
    }
  }, [accessToken, loadSales]);

  const addSale = useCallback(async () => {
    if (!newSale.productName.trim()) {
      Alert.alert("Required", "Product name is required.");
      return;
    }
    const now = new Date().toISOString();
    const today = now.split("T")[0];
    const qty = parseInt(newSale.qty, 10) || 1;
    const price = parseFloat(newSale.price) || 0;

    await db.insert(sales).values({
      productName: newSale.productName.trim(),
      quantitySold: qty,
      finalPrice: price,
      saleDate: today,
      source: newSale.source,
      lastUpdated: now,
    });

    if (accessToken) {
      try {
        await appendSaleToSheet(accessToken, newSale.productName.trim(), qty, price, today);
      } catch {
        // Non-fatal
      }
    }

    setAddModalVisible(false);
    setNewSale({ productName: "", qty: "1", price: "", source: "manual" });
    await loadSales();
  }, [newSale, accessToken, loadSales]);

  // Filter logic
  const now = new Date();
  const filtered = salesData.filter((s) => {
    if (filter === "all") return true;
    const d = new Date(s.saleDate);
    if (filter === "today") return d.toDateString() === now.toDateString();
    if (filter === "week") {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);
      return d >= weekAgo;
    }
    if (filter === "month") {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    return true;
  });

  const totalRevenue = filtered.reduce((s, r) => s + r.finalPrice, 0);
  const totalQty = filtered.reduce((s, r) => s + r.quantitySold, 0);

  const sourceColors: Record<string, "success" | "info" | "default"> = {
    wix: "success",
    sumup: "info",
    manual: "default",
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Sales</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.syncBtn} onPress={syncFromSheets} disabled={syncing}>
            <Ionicons
              name={syncing ? "sync" : "cloud-download-outline"}
              size={20}
              color={Colors.primary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setAddModalVisible(true)}
          >
            <Ionicons name="add" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Revenue Summary */}
      <View style={styles.revenueCard}>
        <View style={styles.revenueItem}>
          <Text style={styles.revenueValue}>€{totalRevenue.toFixed(2)}</Text>
          <Text style={styles.revenueLabel}>Revenue</Text>
        </View>
        <View style={styles.revenueDivider} />
        <View style={styles.revenueItem}>
          <Text style={styles.revenueValue}>{filtered.length}</Text>
          <Text style={styles.revenueLabel}>Sales</Text>
        </View>
        <View style={styles.revenueDivider} />
        <View style={styles.revenueItem}>
          <Text style={styles.revenueValue}>{totalQty}</Text>
          <Text style={styles.revenueLabel}>Items Sold</Text>
        </View>
      </View>

      {/* Date Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {(["today", "week", "month", "all"] as DateFilter[]).map((f) => (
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
              {filterLabel(f)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Sales List */}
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
            icon="trending-up-outline"
            title="No sales found"
            subtitle="Add a manual sale or confirm emails to track sales automatically."
          />
        ) : (
          filtered.map((sale) => (
            <Card key={sale.id} style={styles.saleCard}>
              <View style={styles.saleTop}>
                <Text style={styles.saleProduct} numberOfLines={1}>
                  {sale.productName}
                </Text>
                <Text style={styles.salePrice}>€{sale.finalPrice.toFixed(2)}</Text>
              </View>
              <View style={styles.saleMeta}>
                <Badge
                  label={sale.source.charAt(0).toUpperCase() + sale.source.slice(1)}
                  variant={sourceColors[sale.source] ?? "default"}
                />
                <Text style={styles.saleDate}>{sale.saleDate}</Text>
                <Text style={styles.saleQty}>Qty: {sale.quantitySold}</Text>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Add Sale Modal */}
      <Modal visible={addModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Add Manual Sale</Text>

            <View style={styles.labelInputWrap}>
              <Text style={styles.inputLabel}>Product Name *</Text>
              <TextInput
                style={styles.modalInput}
                value={newSale.productName}
                onChangeText={(v) => setNewSale((p) => ({ ...p, productName: v }))}
                placeholder="e.g. Wooden Bow Tie"
                placeholderTextColor={Colors.textMuted}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.labelInputWrap, { flex: 1 }]}>
                <Text style={styles.inputLabel}>Qty</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newSale.qty}
                  onChangeText={(v) => setNewSale((p) => ({ ...p, qty: v }))}
                  keyboardType="numeric"
                  placeholder="1"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
              <View style={[styles.labelInputWrap, { flex: 2 }]}>
                <Text style={styles.inputLabel}>Price (€)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newSale.price}
                  onChangeText={(v) => setNewSale((p) => ({ ...p, price: v }))}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>

            <View style={styles.labelInputWrap}>
              <Text style={styles.inputLabel}>Source</Text>
              <View style={styles.sourceRow}>
                {(["manual", "wix", "sumup"] as const).map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.sourceBtn,
                      newSale.source === s && styles.sourceBtnActive,
                    ]}
                    onPress={() => setNewSale((p) => ({ ...p, source: s }))}
                  >
                    <Text
                      style={[
                        styles.sourceBtnText,
                        newSale.source === s && styles.sourceBtnTextActive,
                      ]}
                    >
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                onPress={() => setAddModalVisible(false)}
                variant="outline"
              />
              <View style={{ flex: 1 }}>
                <Button title="Add Sale" onPress={addSale} fullWidth />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
  headerActions: { flexDirection: "row", gap: 10 },
  syncBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.woodLight,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  revenueCard: {
    flexDirection: "row",
    backgroundColor: Colors.primary,
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  revenueItem: { flex: 1, alignItems: "center" },
  revenueValue: { fontSize: 22, fontWeight: "800", color: "#fff" },
  revenueLabel: { fontSize: 12, color: "rgba(255,255,255,0.7)", marginTop: 2, fontWeight: "500" },
  revenueDivider: { width: 1, backgroundColor: "rgba(255,255,255,0.3)" },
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
  list: { padding: 20, gap: 10, paddingBottom: 32 },
  saleCard: { gap: 8 },
  saleTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  saleProduct: { fontSize: 15, fontWeight: "700", color: Colors.text, flex: 1, marginRight: 8 },
  salePrice: { fontSize: 16, fontWeight: "800", color: Colors.primary },
  saleMeta: { flexDirection: "row", alignItems: "center", gap: 10 },
  saleDate: { fontSize: 12, color: Colors.textSecondary, flex: 1 },
  saleQty: { fontSize: 12, color: Colors.textSecondary },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalBox: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    gap: 16,
    paddingBottom: 40,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: Colors.text },
  labelInputWrap: { gap: 6 },
  inputLabel: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  modalInput: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.text,
    backgroundColor: Colors.borderLight,
  },
  row: { flexDirection: "row", gap: 12 },
  sourceRow: { flexDirection: "row", gap: 8 },
  sourceBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: "center",
  },
  sourceBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.woodLight },
  sourceBtnText: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  sourceBtnTextActive: { color: Colors.primary },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 8 },
});
