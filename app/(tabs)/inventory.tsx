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
import { eq, desc } from "drizzle-orm";
import { useAuth } from "@/lib/auth/context";
import { db } from "@/lib/db";
import { materials } from "@/lib/db/schema";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Colors } from "@/constants/colors";
import { getMaterialsFromSheet, updateMaterialStock } from "@/lib/sheets";

type Material = typeof materials.$inferSelect;

export default function InventoryScreen() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<Material[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [editingItem, setEditingItem] = useState<Material | null>(null);
  const [newStock, setNewStock] = useState("");
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newMaterial, setNewMaterial] = useState({ name: "", unitCost: "", stock: "", threshold: "5", supplier: "", unit: "pcs" });

  const loadItems = useCallback(async () => {
    const rows = await db.select().from(materials).orderBy(materials.name);
    setItems(rows);
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadItems();
    setRefreshing(false);
  }, [loadItems]);

  const syncFromSheets = useCallback(async () => {
    if (!accessToken) return;
    setSyncing(true);
    try {
      const sheetMaterials = await getMaterialsFromSheet(accessToken);
      const now = new Date().toISOString();
      for (const m of sheetMaterials) {
        if (!m.name) continue;
        const existing = await db
          .select()
          .from(materials)
          .where(eq(materials.name, m.name));
        if (existing.length > 0) {
          await db
            .update(materials)
            .set({ unitCost: m.unitCost, currentStock: m.currentStock, lastUpdated: now })
            .where(eq(materials.name, m.name));
        } else {
          await db.insert(materials).values({
            name: m.name,
            unitCost: m.unitCost,
            currentStock: m.currentStock,
            reorderThreshold: 5,
            lastUpdated: now,
          });
        }
      }
      await loadItems();
      Alert.alert("Synced", `${sheetMaterials.length} materials loaded from Google Sheets.`);
    } catch (err: any) {
      Alert.alert("Sync Error", err.message ?? "Failed to sync from Sheets.");
    } finally {
      setSyncing(false);
    }
  }, [accessToken, loadItems]);

  const openEditStock = useCallback((item: Material) => {
    setEditingItem(item);
    setNewStock(String(item.currentStock));
  }, []);

  const saveStock = useCallback(async () => {
    if (!editingItem) return;
    const stockNum = parseInt(newStock, 10);
    if (isNaN(stockNum) || stockNum < 0) {
      Alert.alert("Invalid", "Please enter a valid stock count.");
      return;
    }
    const now = new Date().toISOString();
    await db
      .update(materials)
      .set({ currentStock: stockNum, lastUpdated: now })
      .where(eq(materials.id, editingItem.id));

    if (accessToken) {
      try {
        await updateMaterialStock(accessToken, editingItem.id, editingItem.unitCost, stockNum);
      } catch {
        // Non-fatal — local update succeeded
      }
    }

    setEditingItem(null);
    await loadItems();
  }, [editingItem, newStock, accessToken, loadItems]);

  const addMaterial = useCallback(async () => {
    if (!newMaterial.name.trim()) {
      Alert.alert("Required", "Material name is required.");
      return;
    }
    const now = new Date().toISOString();
    await db.insert(materials).values({
      name: newMaterial.name.trim(),
      unitCost: parseFloat(newMaterial.unitCost) || 0,
      currentStock: parseInt(newMaterial.stock, 10) || 0,
      reorderThreshold: parseInt(newMaterial.threshold, 10) || 5,
      supplierName: newMaterial.supplier || null,
      unit: newMaterial.unit || "pcs",
      lastUpdated: now,
    });
    setAddModalVisible(false);
    setNewMaterial({ name: "", unitCost: "", stock: "", threshold: "5", supplier: "", unit: "pcs" });
    await loadItems();
  }, [newMaterial, loadItems]);

  const filtered = items.filter((i) =>
    i.name.toLowerCase().includes(search.toLowerCase())
  );

  const lowStock = filtered.filter((i) => i.currentStock <= i.reorderThreshold);
  const normalStock = filtered.filter((i) => i.currentStock > i.reorderThreshold);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Inventory</Text>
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

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={Colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search materials..."
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Stats Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statNum}>{items.length}</Text>
          <Text style={styles.statLbl}>Total</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statNum, { color: Colors.danger }]}>{lowStock.length}</Text>
          <Text style={styles.statLbl}>Low Stock</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statNum, { color: Colors.success }]}>{normalStock.length}</Text>
          <Text style={styles.statLbl}>OK</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon="cube-outline"
            title="No materials yet"
            subtitle="Add materials manually or sync from Google Sheets."
          />
        ) : (
          <>
            {lowStock.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>⚠️ Low Stock</Text>
                {lowStock.map((item) => (
                  <MaterialRow key={item.id} item={item} onEdit={openEditStock} />
                ))}
              </>
            )}
            {normalStock.length > 0 && (
              <>
                {lowStock.length > 0 && (
                  <Text style={[styles.sectionLabel, { marginTop: 16 }]}>✅ In Stock</Text>
                )}
                {normalStock.map((item) => (
                  <MaterialRow key={item.id} item={item} onEdit={openEditStock} />
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Edit Stock Modal */}
      <Modal visible={!!editingItem} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Update Stock</Text>
            <Text style={styles.modalSubtitle}>{editingItem?.name}</Text>
            <TextInput
              style={styles.modalInput}
              value={newStock}
              onChangeText={setNewStock}
              keyboardType="numeric"
              placeholder="New stock count"
              autoFocus
            />
            <View style={styles.modalActions}>
              <Button title="Cancel" onPress={() => setEditingItem(null)} variant="outline" />
              <View style={{ flex: 1 }}>
                <Button title="Save" onPress={saveStock} fullWidth />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Material Modal */}
      <Modal visible={addModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalBox}>
            <Text style={styles.modalTitle}>Add Material</Text>
            <LabelInput
              label="Name *"
              value={newMaterial.name}
              onChangeText={(v) => setNewMaterial((p) => ({ ...p, name: v }))}
              placeholder="e.g. Oak Wood"
            />
            <LabelInput
              label="Unit Cost (€)"
              value={newMaterial.unitCost}
              onChangeText={(v) => setNewMaterial((p) => ({ ...p, unitCost: v }))}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <LabelInput
              label="Current Stock"
              value={newMaterial.stock}
              onChangeText={(v) => setNewMaterial((p) => ({ ...p, stock: v }))}
              placeholder="0"
              keyboardType="numeric"
            />
            <LabelInput
              label="Reorder Threshold"
              value={newMaterial.threshold}
              onChangeText={(v) => setNewMaterial((p) => ({ ...p, threshold: v }))}
              placeholder="5"
              keyboardType="numeric"
            />
            <LabelInput
              label="Supplier"
              value={newMaterial.supplier}
              onChangeText={(v) => setNewMaterial((p) => ({ ...p, supplier: v }))}
              placeholder="e.g. Holz GmbH"
            />
            <LabelInput
              label="Unit"
              value={newMaterial.unit}
              onChangeText={(v) => setNewMaterial((p) => ({ ...p, unit: v }))}
              placeholder="pcs, m, kg..."
            />
            <View style={styles.modalActions}>
              <Button title="Cancel" onPress={() => setAddModalVisible(false)} variant="outline" />
              <View style={{ flex: 1 }}>
                <Button title="Add" onPress={addMaterial} fullWidth />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function MaterialRow({
  item,
  onEdit,
}: {
  item: Material;
  onEdit: (item: Material) => void;
}) {
  const isLow = item.currentStock <= item.reorderThreshold;
  const isCritical = item.currentStock === 0;

  return (
    <Card style={styles.materialCard}>
      <View style={styles.materialTop}>
        <View style={styles.materialInfo}>
          <Text style={styles.materialName}>{item.name}</Text>
          {item.supplierName && (
            <Text style={styles.materialSupplier}>{item.supplierName}</Text>
          )}
        </View>
        <Badge
          label={isCritical ? "Out of Stock" : isLow ? "Reorder Soon" : "In Stock"}
          variant={isCritical ? "danger" : isLow ? "warning" : "success"}
        />
      </View>

      <View style={styles.materialMeta}>
        <MetaItem label="Stock" value={`${item.currentStock} ${item.unit ?? "pcs"}`} />
        <MetaItem label="Unit Cost" value={`€${item.unitCost.toFixed(2)}`} />
        <MetaItem label="Reorder at" value={`${item.reorderThreshold} ${item.unit ?? "pcs"}`} />
      </View>

      {/* Stock bar */}
      <View style={styles.stockBarBg}>
        <View
          style={[
            styles.stockBarFill,
            {
              width: `${Math.min(100, (item.currentStock / Math.max(item.reorderThreshold * 2, 1)) * 100)}%`,
              backgroundColor: isCritical
                ? Colors.danger
                : isLow
                ? Colors.warning
                : Colors.success,
            },
          ]}
        />
      </View>

      <TouchableOpacity style={styles.editStockBtn} onPress={() => onEdit(item)}>
        <Ionicons name="create-outline" size={16} color={Colors.primary} />
        <Text style={styles.editStockText}>Update Stock</Text>
      </TouchableOpacity>
    </Card>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaItem}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue}>{value}</Text>
    </View>
  );
}

function LabelInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "decimal-pad" | "numeric";
}) {
  return (
    <View style={styles.labelInputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={styles.modalInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        keyboardType={keyboardType ?? "default"}
      />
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
  headerActions: { flexDirection: "row", gap: 10, alignItems: "center" },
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
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  searchIcon: { marginRight: 8 },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.text,
  },
  statsBar: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    marginHorizontal: 20,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statItem: { flex: 1, alignItems: "center" },
  statNum: { fontSize: 24, fontWeight: "800", color: Colors.text },
  statLbl: { fontSize: 12, color: Colors.textSecondary, fontWeight: "500" },
  statDivider: { width: 1, backgroundColor: Colors.border },
  list: { padding: 20, paddingBottom: 32, gap: 10 },
  sectionLabel: { fontSize: 13, fontWeight: "700", color: Colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  materialCard: { gap: 10 },
  materialTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  materialInfo: { flex: 1, marginRight: 8 },
  materialName: { fontSize: 16, fontWeight: "700", color: Colors.text },
  materialSupplier: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  materialMeta: { flexDirection: "row", gap: 0 },
  metaItem: { flex: 1 },
  metaLabel: { fontSize: 11, color: Colors.textMuted, fontWeight: "500" },
  metaValue: { fontSize: 14, fontWeight: "600", color: Colors.text, marginTop: 2 },
  stockBarBg: {
    height: 6,
    backgroundColor: Colors.borderLight,
    borderRadius: 3,
    overflow: "hidden",
  },
  stockBarFill: { height: 6, borderRadius: 3 },
  editStockBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-end",
    paddingVertical: 4,
  },
  editStockText: { fontSize: 13, fontWeight: "600", color: Colors.primary },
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
  modalSubtitle: { fontSize: 15, color: Colors.textSecondary },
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
  modalActions: { flexDirection: "row", gap: 12, marginTop: 8 },
  labelInputWrap: { gap: 6 },
  inputLabel: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
});
