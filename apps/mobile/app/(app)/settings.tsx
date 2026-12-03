import { ThemedSwitch } from "@/components/ui/ThemedSwitch";
import { router, Stack } from "expo-router";
import { stackHeaderOptions } from "@/components/ui/PageHeader";
import { Alert, Linking, ScrollView, StyleSheet, View } from "react-native";
import { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as SecureStore from "expo-secure-store";

import {
  ArrowUpRight,
  ChevronRight,
  LockKeyhole,
  Mail,
} from "lucide-react-native";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { Button } from "@/components/ui/Button";
import { useLock } from "@/lib/lock-context";
import { LockType } from "@/lib/async-storage";
import { makeStyles } from "@/lib/make-styles";
import { useTheme, useToggleTheme } from "@/lib/theme-context";
import { fontSize, fontFamilies, themes } from "@/lib/themes";
import {
  getAuthPreference,
  setAuthPreference,
  getOrCreateDbKey,
} from "@/lib/locking";

const supportEmail = "developer@midwifesnotebook.com";
const supportLinks = [
  {
    label: "Contact & report a bug",
    url: `mailto:${supportEmail}?subject=Midwife%27s%20Notebook`,
    icon: Mail,
    fallback: supportEmail,
  },
  {
    label: "Support",
    url: "https://www.midwifesnotebook.com/support/",
    icon: ArrowUpRight,
  },
  {
    label: "Privacy policy",
    url: "https://www.midwifesnotebook.com/privacy/",
    icon: ArrowUpRight,
  },
  {
    label: "Midwife’s Notebook website",
    url: "https://www.midwifesnotebook.com",
    icon: ArrowUpRight,
  },
  {
    label: "Developer website",
    domain: "davidasix.com",
    url: "https://davidasix.com",
    icon: ArrowUpRight,
  },
];

/** Show the destination when the device has no app that can open the link. */
async function openLink(link: (typeof supportLinks)[number]) {
  try {
    await Linking.openURL(link.url);
  } catch {
    Alert.alert("Couldn't open link", link.fallback ?? link.url);
  }
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { lock } = useLock();
  const toggleTheme = useToggleTheme();
  const styles = useStyles();
  const theme = useTheme();
  const [authPref, setAuthPref] = useState<LockType | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState<boolean | null>(
    null,
  );
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const init = async () => {
      const [pref, storeAvailable] = await Promise.all([
        getAuthPreference(),
        SecureStore.isAvailableAsync(),
      ]);
      setAuthPref(pref);
      setBiometricAvailable(
        storeAvailable && SecureStore.canUseBiometricAuthentication(),
      );
    };
    init();
  }, []);

  const handleToggleLock = async (enabled: boolean) => {
    const newPref = enabled ? LockType.Secure : LockType.Unsecure;
    const prevPref = authPref;
    setAuthPref(newPref);
    setUpdating(true);
    try {
      await setAuthPreference(newPref);
      await getOrCreateDbKey();
    } catch (error) {
      console.error("Failed to update auth preference:", error);
      if (prevPref) await setAuthPreference(prevPref);
      setAuthPref(prevPref);
    } finally {
      setUpdating(false);
    }
  };

  const lockEnabled = authPref === LockType.Secure;
  const toggleDisabled = updating || (!biometricAvailable && !lockEnabled);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: 20 + insets.bottom },
      ]}
    >
      <Stack.Screen
        options={stackHeaderOptions("Settings", undefined, "Preferences")}
      />
      <View>
        <Text accessibilityRole="header" style={styles.sectionHeader}>
          Appearance
        </Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Theme</Text>
          <SegmentedControl
            accessibilityLabel="Theme"
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            value={theme === themes.dark ? "dark" : "light"}
            onChange={toggleTheme}
          />
        </View>
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.sectionHeader}>
          Security
        </Text>
        <View style={styles.row}>
          <View style={styles.rowContent}>
            <Text style={styles.rowLabel}>App lock</Text>
            <Text style={styles.rowDesc}>
              {biometricAvailable === false && !lockEnabled
                ? "Biometrics are unavailable on this device."
                : "Require device authentication to open the app."}
            </Text>
          </View>
          <ThemedSwitch
            accessibilityLabel="App lock"
            value={lockEnabled}
            onValueChange={handleToggleLock}
            disabled={toggleDisabled}
          />
        </View>
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.sectionHeader}>
          Help &amp; about
        </Text>
        <Button
          variant="ghost"
          size="bare"
          accessibilityLabel="Review onboarding"
          style={styles.linkButton}
          onPress={() =>
            router.push({ pathname: "/onboarding", params: { mode: "review" } })
          }
        >
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Review onboarding</Text>
            <ChevronRight color={theme.primary} size={18} strokeWidth={1.75} />
          </View>
        </Button>
        {supportLinks.map((link) => (
          <Button
            key={link.url}
            variant="ghost"
            size="bare"
            accessibilityRole="link"
            accessibilityLabel={[link.label, link.domain]
              .filter(Boolean)
              .join(", ")}
            style={styles.linkButton}
            onPress={() => openLink(link)}
          >
            <View style={styles.row}>
              <Text style={[styles.rowLabel, styles.linkLabel]}>
                {link.label}
              </Text>
              {link.domain && <Text style={styles.rowDesc}>{link.domain}</Text>}
              <link.icon color={theme.primary} size={18} strokeWidth={1.75} />
            </View>
          </Button>
        ))}
      </View>
      {lockEnabled && (
        <Button
          title="Lock now"
          icon={
            <LockKeyhole color={theme.primary} size={18} strokeWidth={1.75} />
          }
          variant="secondary"
          style={styles.lockAction}
          onPress={lock}
          disabled={updating}
        />
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  container: { flexGrow: 1, padding: 20, paddingTop: 24, gap: 28 },
  sectionHeader: {
    fontFamily: fontFamilies.base.bold,
    fontSize: fontSize.xs,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: theme.mutedForeground,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 52,
    paddingVertical: 8,
    gap: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border,
  },
  rowContent: { flex: 1, gap: 4 },
  rowLabel: {
    flexShrink: 1,
    fontFamily: fontFamilies.base.medium,
    fontSize: fontSize.md,
    color: theme.foreground,
  },
  rowDesc: {
    fontSize: fontSize.sm,
    color: theme.mutedForeground,
    lineHeight: 19,
  },
  linkLabel: { flex: 1 },
  linkButton: { alignItems: "stretch" },
  lockAction: { marginTop: "auto" },
}));
