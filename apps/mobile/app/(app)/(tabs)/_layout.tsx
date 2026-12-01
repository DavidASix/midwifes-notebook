import { router, Tabs } from "expo-router";
import {
  Calculator,
  CalendarDays,
  ChartColumn,
  Settings,
  Users,
} from "lucide-react-native";
import { useTheme } from "@/lib/theme-context";
import { PageHeader } from "@/components/ui/PageHeader";

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        sceneStyle: { backgroundColor: theme.background },
        header: ({ options, route }) => (
          <PageHeader title={options.title ?? route.name} />
        ),
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.mutedForeground,
        tabBarStyle: {
          backgroundColor: theme.background,
          borderTopColor: theme.border,
        },
      }}
    >
      <Tabs.Screen
        name="tools"
        options={{
          title: "Tools",
          tabBarIcon: ({ color, size }) => (
            <Calculator color={color} size={size} />
          ),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="clients"
        options={{
          title: "Clients",
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: "Calendar",
          tabBarIcon: ({ color, size }) => (
            <CalendarDays color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="statistics"
        options={{
          title: "Statistics",
          tabBarIcon: ({ color, size }) => (
            <ChartColumn color={color} size={size} />
          ),
          header: () => (
            <PageHeader
              title="Statistics"
              buttons={[
                {
                  label: "Settings",
                  icon: Settings,
                  onPress: () => router.push("/settings"),
                },
              ]}
            />
          ),
        }}
      />
    </Tabs>
  );
}
