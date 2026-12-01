import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";

import { StatusBar } from "expo-status-bar";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StyleSheet } from "react-native";

import { AppToast } from "@/components/AppToast";
import { useAppFonts } from "@/hooks/useAppFonts";

import { ThemeProvider, useTheme } from "@/lib/theme-context";
import { PageHeader } from "@/components/ui/PageHeader";
import { LockProvider } from "@/lib/lock-context";

SplashScreen.preventAutoHideAsync();

function RootLayoutContent() {
  const theme = useTheme();
  return (
    <>
      <Stack
        initialRouteName={"onboarding"}
        screenOptions={{
          contentStyle: { backgroundColor: theme.background },
          header: ({ options, route }) => (
            <PageHeader
              title={options.title ?? route.name}
              backButton={{ onPress: () => router.back() }}
            />
          ),
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="lock" options={{ headerShown: false }} />
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style={theme.statusBarIcons} />
      <AppToast />
    </>
  );
}

export default function RootLayout() {
  const fontsLoaded = useAppFonts();

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <KeyboardProvider>
      <GestureHandlerRootView style={styles.container}>
        <ThemeProvider>
          <LockProvider>
            <RootLayoutContent />
          </LockProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </KeyboardProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
