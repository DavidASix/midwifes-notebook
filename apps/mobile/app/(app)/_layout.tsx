import { Stack, router, Redirect } from "expo-router";
import { useTheme } from "@/lib/theme-context";
import { PageHeader } from "@/components/ui/PageHeader";
import { useLock } from "@/lib/lock-context";

/**
 * Layout for the authenticated route group
 */
export default function AppLayout() {
  const theme = useTheme();
  const { isLocked } = useLock();

  if (isLocked) {
    return <Redirect href="/lock" />;
  }

  return (
    <Stack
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
      <Stack.Screen name="settings" options={{ title: "Settings" }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
