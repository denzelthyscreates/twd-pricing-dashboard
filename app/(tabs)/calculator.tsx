import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth/context";
import { db } from "@/lib/db";
import { sales } from "@/lib/db/schema";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Colors } from "@/constants/colors";
import { appendSaleToSheet } from "@/lib/sheets";

const VAT_RATE = 0.19;

interface Inputs {
  productName: string;
  materialCost: string;
  laborHours: string;
  hourlyRate: string;
  equipmentCost: string;
  otherCost: string;
  profitMargin: string;
  quantity: string;
}

interface Breakdown {
  materialCost: number;
  laborCost: number;
  equipmentCost: number;
  otherCost: number;
  subtotal: number;
  profit: number;
  priceExVat: number;
  vat: number;
  finalPrice: number;
  pricePerUnit: number;
}

function calculate(inputs: Inputs): Breakdown {
  const materialCost = parseFloat(inputs.materialCost) || 0;
  const laborHours = parseFloat(inputs.laborHours) || 0;
  const hourlyRate = parseFloat(inputs.hourlyRate) || 25;
  const equipmentCost = parseFloat(inputs.equipmentCost) || 0;
  const otherCost = parseFloat(inputs.otherCost) || 0;
  const profitMarginPct = parseFloat(inputs.profitMargin) || 30;
  const quantity = parseInt(inputs.quantity, 10) || 1;

  const laborCost = laborHours * hourlyRate;
  const subtotal = materialCost + laborCost + equipmentCost + otherCost;
  const profit = subtotal * (profitMarginPct / 100);
  const priceExVat = subtotal + profit;
  const vat = priceExVat * VAT_RATE;
  const finalPrice = priceExVat + vat;
  const pricePerUnit = quantity > 1 ? finalPrice / quantity : finalPrice;

  return {
    materialCost,
    laborCost,
    equipmentCost,
    otherCost,
    subtotal,
    profit,
    priceExVat,
    vat,
    finalPrice,
    pricePerUnit,
  };
}

export default function CalculatorScreen() {
  const { accessToken } = useAuth();
  const [inputs, setInputs] = useState<Inputs>({
    productName: "",
    materialCost: "",
    laborHours: "",
    hourlyRate: "25",
    equipmentCost: "",
    otherCost: "",
    profitMargin: "30",
    quantity: "1",
  });
  const [saving, setSaving] = useState(false);

  const set = useCallback(
    (key: keyof Inputs) => (value: string) =>
      setInputs((prev) => ({ ...prev, [key]: value })),
    []
  );

  const breakdown = useMemo(() => calculate(inputs), [inputs]);

  const reset = useCallback(() => {
    setInputs({
      productName: "",
      materialCost: "",
      laborHours: "",
      hourlyRate: "25",
      equipmentCost: "",
      otherCost: "",
      profitMargin: "30",
      quantity: "1",
    });
  }, []);

  const saveToPriceList = useCallback(async () => {
    if (!inputs.productName.trim()) {
      Alert.alert("Required", "Please enter a product name before saving.");
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const today = now.split("T")[0];
    const qty = parseInt(inputs.quantity, 10) || 1;

    try {
      await db.insert(sales).values({
        productName: inputs.productName.trim(),
        quantitySold: qty,
        finalPrice: breakdown.finalPrice,
        saleDate: today,
        source: "manual",
        lastUpdated: now,
      });

      if (accessToken) {
        await appendSaleToSheet(
          accessToken,
          inputs.productName.trim(),
          qty,
          breakdown.finalPrice,
          today
        );
      }

      Alert.alert("Saved!", `"${inputs.productName}" added to Price List and synced to Google Sheets.`);
    } catch (err: any) {
      Alert.alert("Error", err.message ?? "Failed to save.");
    } finally {
      setSaving(false);
    }
  }, [inputs, breakdown, accessToken]);

  const pct = (value: number, total: number) =>
    total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Pricing Calculator</Text>
          <TouchableOpacity onPress={reset}>
            <Ionicons name="refresh-outline" size={22} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Product name */}
        <Card style={styles.inputCard}>
          <Text style={styles.cardTitle}>Product Details</Text>
          <InputRow
            label="Product Name"
            value={inputs.productName}
            onChangeText={set("productName")}
            placeholder="e.g. Wooden Bow Tie – Oak"
          />
          <InputRow
            label="Quantity"
            value={inputs.quantity}
            onChangeText={set("quantity")}
            placeholder="1"
            keyboardType="numeric"
            suffix="pcs"
          />
        </Card>

        {/* Costs */}
        <Card style={styles.inputCard}>
          <Text style={styles.cardTitle}>Costs</Text>
          <InputRow
            label="Material Cost"
            value={inputs.materialCost}
            onChangeText={set("materialCost")}
            placeholder="0.00"
            keyboardType="decimal-pad"
            prefix="€"
          />
          <InputRow
            label="Labor Hours"
            value={inputs.laborHours}
            onChangeText={set("laborHours")}
            placeholder="0.5"
            keyboardType="decimal-pad"
            suffix="hrs"
          />
          <InputRow
            label="Hourly Rate"
            value={inputs.hourlyRate}
            onChangeText={set("hourlyRate")}
            placeholder="25.00"
            keyboardType="decimal-pad"
            prefix="€"
            suffix="/hr"
          />
          <InputRow
            label="Equipment / Machine"
            value={inputs.equipmentCost}
            onChangeText={set("equipmentCost")}
            placeholder="0.00"
            keyboardType="decimal-pad"
            prefix="€"
          />
          <InputRow
            label="Other Costs"
            value={inputs.otherCost}
            onChangeText={set("otherCost")}
            placeholder="0.00"
            keyboardType="decimal-pad"
            prefix="€"
          />
        </Card>

        {/* Margin */}
        <Card style={styles.inputCard}>
          <Text style={styles.cardTitle}>Profit Margin</Text>
          <InputRow
            label="Margin"
            value={inputs.profitMargin}
            onChangeText={set("profitMargin")}
            placeholder="30"
            keyboardType="numeric"
            suffix="%"
          />
          {/* Preset buttons */}
          <View style={styles.presetRow}>
            {[20, 30, 40, 50, 60].map((m) => (
              <TouchableOpacity
                key={m}
                style={[
                  styles.presetBtn,
                  inputs.profitMargin === String(m) && styles.presetBtnActive,
                ]}
                onPress={() => set("profitMargin")(String(m))}
              >
                <Text
                  style={[
                    styles.presetBtnText,
                    inputs.profitMargin === String(m) && styles.presetBtnTextActive,
                  ]}
                >
                  {m}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Breakdown */}
        <Card style={styles.breakdownCard}>
          <Text style={styles.cardTitle}>Cost Breakdown</Text>

          <BreakdownRow
            label="Materials"
            value={breakdown.materialCost}
            pct={pct(breakdown.materialCost, breakdown.subtotal)}
            color="#8B4513"
          />
          <BreakdownRow
            label="Labor"
            value={breakdown.laborCost}
            pct={pct(breakdown.laborCost, breakdown.subtotal)}
            color="#7C3AED"
          />
          <BreakdownRow
            label="Equipment"
            value={breakdown.equipmentCost}
            pct={pct(breakdown.equipmentCost, breakdown.subtotal)}
            color="#0891B2"
          />
          <BreakdownRow
            label="Other"
            value={breakdown.otherCost}
            pct={pct(breakdown.otherCost, breakdown.subtotal)}
            color="#6B7280"
          />

          <View style={styles.breakdownDivider} />

          <View style={styles.subtotalRow}>
            <Text style={styles.subtotalLabel}>Cost Subtotal</Text>
            <Text style={styles.subtotalValue}>€{breakdown.subtotal.toFixed(2)}</Text>
          </View>
          <View style={styles.subtotalRow}>
            <Text style={styles.subtotalLabel}>
              Profit ({inputs.profitMargin || "0"}%)
            </Text>
            <Text style={[styles.subtotalValue, { color: Colors.success }]}>
              +€{breakdown.profit.toFixed(2)}
            </Text>
          </View>
          <View style={styles.subtotalRow}>
            <Text style={styles.subtotalLabel}>Price (ex VAT)</Text>
            <Text style={styles.subtotalValue}>€{breakdown.priceExVat.toFixed(2)}</Text>
          </View>
          <View style={styles.subtotalRow}>
            <Text style={styles.subtotalLabel}>VAT (19%)</Text>
            <Text style={[styles.subtotalValue, { color: Colors.warning }]}>
              +€{breakdown.vat.toFixed(2)}
            </Text>
          </View>
        </Card>

        {/* Final Price */}
        <View style={styles.finalPriceCard}>
          <View>
            <Text style={styles.finalLabel}>Final Price (incl. VAT)</Text>
            {parseInt(inputs.quantity, 10) > 1 && (
              <Text style={styles.perUnit}>
                €{breakdown.pricePerUnit.toFixed(2)} per unit
              </Text>
            )}
          </View>
          <Text style={styles.finalValue}>€{breakdown.finalPrice.toFixed(2)}</Text>
        </View>

        {/* Save Button */}
        <View style={styles.saveWrap}>
          <Button
            title={saving ? "Saving..." : "Save to Price List"}
            onPress={saveToPriceList}
            loading={saving}
            fullWidth
            size="lg"
            icon={<Ionicons name="cloud-upload-outline" size={20} color="#fff" />}
          />
          <Text style={styles.saveHint}>
            Saves to local database and syncs to Google Sheets (PRICE LIST tab)
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InputRow({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  prefix,
  suffix,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "decimal-pad" | "numeric";
  prefix?: string;
  suffix?: string;
}) {
  return (
    <View style={styles.inputRow}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        {prefix && <Text style={styles.inputAffix}>{prefix}</Text>}
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboardType ?? "default"}
        />
        {suffix && <Text style={styles.inputAffix}>{suffix}</Text>}
      </View>
    </View>
  );
}

function BreakdownRow({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: number;
  pct: number;
  color: string;
}) {
  return (
    <View style={styles.bRow}>
      <View style={styles.bLeft}>
        <View style={[styles.bDot, { backgroundColor: color }]} />
        <Text style={styles.bLabel}>{label}</Text>
        <Text style={styles.bPct}>{pct}%</Text>
      </View>
      <Text style={styles.bValue}>€{value.toFixed(2)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { padding: 20, paddingBottom: 40, gap: 16 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  title: { fontSize: 24, fontWeight: "800", color: Colors.text },
  inputCard: { gap: 14 },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  inputRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  inputLabel: { fontSize: 14, color: Colors.text, fontWeight: "500", flex: 1 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.borderLight,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: 10,
    minWidth: 120,
  },
  input: {
    paddingVertical: 10,
    fontSize: 16,
    color: Colors.text,
    fontWeight: "600",
    textAlign: "right",
    flex: 1,
    minWidth: 70,
  },
  inputAffix: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  presetRow: { flexDirection: "row", gap: 8 },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: "center",
    backgroundColor: Colors.borderLight,
  },
  presetBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.woodLight },
  presetBtnText: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  presetBtnTextActive: { color: Colors.primary },
  breakdownCard: { gap: 10 },
  breakdownDivider: { height: 1, backgroundColor: Colors.border, marginVertical: 4 },
  bRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  bLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  bDot: { width: 10, height: 10, borderRadius: 5 },
  bLabel: { fontSize: 14, color: Colors.text },
  bPct: { fontSize: 12, color: Colors.textMuted },
  bValue: { fontSize: 14, fontWeight: "700", color: Colors.text },
  subtotalRow: { flexDirection: "row", justifyContent: "space-between" },
  subtotalLabel: { fontSize: 14, color: Colors.textSecondary },
  subtotalValue: { fontSize: 14, fontWeight: "700", color: Colors.text },
  finalPriceCard: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    padding: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  finalLabel: { fontSize: 14, color: "rgba(255,255,255,0.8)", fontWeight: "500" },
  perUnit: { fontSize: 12, color: "rgba(255,255,255,0.6)", marginTop: 2 },
  finalValue: { fontSize: 32, fontWeight: "800", color: "#fff" },
  saveWrap: { gap: 10 },
  saveHint: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
});
