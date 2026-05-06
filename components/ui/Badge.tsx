import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Colors } from "@/constants/colors";

type BadgeVariant = "default" | "success" | "warning" | "danger" | "info" | "wood";

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

export function Badge({ label, variant = "default" }: BadgeProps) {
  return (
    <View style={[styles.badge, styles[variant]]}>
      <Text style={[styles.text, styles[`text_${variant}`]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
  },
  default: { backgroundColor: Colors.borderLight },
  success: { backgroundColor: Colors.successLight },
  warning: { backgroundColor: Colors.warningLight },
  danger: { backgroundColor: Colors.dangerLight },
  info: { backgroundColor: "#DBEAFE" },
  wood: { backgroundColor: Colors.woodLight },
  text_default: { color: Colors.textSecondary },
  text_success: { color: "#16A34A" },
  text_warning: { color: "#D97706" },
  text_danger: { color: "#DC2626" },
  text_info: { color: "#2563EB" },
  text_wood: { color: Colors.primary },
});
