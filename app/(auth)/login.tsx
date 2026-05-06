import React from "react";
import {
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth/context";
import { Button } from "@/components/ui/Button";
import { Colors } from "@/constants/colors";

export default function LoginScreen() {
  const { signIn, isSigningIn } = useAuth();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.logoWrap}>
            <Ionicons name="leaf" size={48} color={Colors.primary} />
          </View>
          <Text style={styles.brand}>Thys Wood Design</Text>
          <Text style={styles.tagline}>Business Manager</Text>
        </View>

        {/* Features */}
        <View style={styles.features}>
          <FeatureRow
            icon="mail-outline"
            title="Automatic Email Processing"
            desc="Scan invoices, Wix orders & SumUp receipts automatically"
          />
          <FeatureRow
            icon="document-text-outline"
            title="Google Sheets Sync"
            desc="Materials and sales data stay in sync with your spreadsheet"
          />
          <FeatureRow
            icon="layers-outline"
            title="Inventory Management"
            desc="Track stock levels and get reorder alerts"
          />
          <FeatureRow
            icon="calculator-outline"
            title="Pricing Calculator"
            desc="Calculate product prices with real-time cost breakdown"
          />
        </View>

        {/* Sign-in */}
        <View style={styles.signInWrap}>
          <Button
            title={isSigningIn ? "Connecting..." : "Sign in with Google"}
            onPress={signIn}
            loading={isSigningIn}
            size="lg"
            fullWidth
            icon={<Ionicons name="logo-google" size={20} color="#fff" />}
          />
          <Text style={styles.hint}>
            Grants access to Gmail & Google Sheets for your business account.
            No data is shared with third parties.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function FeatureRow({
  icon,
  title,
  desc,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
}) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={22} color={Colors.primary} />
      </View>
      <View style={styles.featureText}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDesc}>{desc}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingVertical: 48,
    justifyContent: "space-between",
  },
  hero: {
    alignItems: "center",
    marginBottom: 48,
  },
  logoWrap: {
    width: 100,
    height: 100,
    borderRadius: 28,
    backgroundColor: Colors.woodLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  brand: {
    fontSize: 28,
    fontWeight: "800",
    color: Colors.text,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 16,
    color: Colors.textSecondary,
    marginTop: 4,
    fontWeight: "500",
  },
  features: {
    gap: 20,
    marginBottom: 48,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.woodLight,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  signInWrap: {
    gap: 16,
  },
  hint: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 18,
  },
});
