import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Fingerprint, LockKeyhole } from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useTheme } from "@/lib/theme-context";
import { makeStyles } from "@/lib/make-styles";
import { fontFamilies, fontSize, radius } from "@/lib/themes";
import { useLock } from "@/lib/lock-context";
import { LockType } from "@/lib/async-storage";
import { getAuthPreference } from "@/lib/locking";
import { router } from "expo-router";
import { useEffect, useState } from "react";

export default function LockScreen() {
  const theme = useTheme();
  const styles = useStyles();
  const { unlock } = useLock();
  const [showAuthentication, setShowAuthentication] = useState(false);

  const authenticate = async () => {
    try {
      await unlock();
      router.replace("(app)");
    } catch (error) {
      console.error("Authentication failed:", error);
    }
  };

  useEffect(() => {
    // Ignore asynchronous work if navigation unmounts this route first.
    let cancelled = false;

    const bypassLockIfDisabled = async () => {
      try {
        const authPreference = await getAuthPreference();
        if (cancelled) return;

        if (authPreference === LockType.Unsecure) {
          // Opening the database is still required even without an auth prompt.
          await unlock();
          if (!cancelled) router.replace("/(app)");
          return;
        }

        // Secure (or missing) preferences require an explicit unlock attempt.
        setShowAuthentication(true);
      } catch (error) {
        console.error("Failed to open app:", error);
        if (!cancelled) setShowAuthentication(true);
      }
    };

    void bypassLockIfDisabled();

    return () => {
      cancelled = true;
    };
  }, [unlock]);

  if (!showAuthentication) return null;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.identity}>
          <View style={styles.icon}>
            <LockKeyhole
              size={30}
              strokeWidth={1.75}
              color={theme.accentForeground}
            />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            Midwife’s Notebook
          </Text>
          <Text style={styles.message}>Unlock to view</Text>
        </View>
        <Button
          accessibilityLabel="Unlock notebook"
          onPress={authenticate}
          style={styles.unlockButton}
        >
          <Fingerprint
            size={26}
            color={theme.primaryForeground}
            strokeWidth={1.75}
          />
          <Text style={styles.unlockLabel}>Unlock notebook</Text>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  content: { flexGrow: 1, padding: 20, gap: 20 },
  identity: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.accent,
    marginBottom: 18,
  },
  title: {
    fontFamily: fontFamilies.heading.bold,
    fontSize: 32,
    textAlign: "center",
  },
  unlockButton: {
    minHeight: 64,
    borderRadius: radius["3xl"],
    flexDirection: "row",
    gap: 12,
  },
  unlockLabel: {
    flexShrink: 1,
    fontFamily: fontFamilies.base.semiBold,
    fontSize: fontSize.xl,
    color: theme.primaryForeground,
  },
  message: {
    marginTop: 6,
    color: theme.mutedForeground,
    fontSize: fontSize.md,
    textAlign: "center",
  },
}));
