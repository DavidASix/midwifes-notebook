import { Stack, Redirect } from "expo-router";
import { useTheme } from "@/lib/theme-context";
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
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
