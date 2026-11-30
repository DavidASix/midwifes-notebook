import { Tabs } from "expo-router";
import {
  Calculator,
  CalendarDays,
  ChartColumn,
  Users,
} from "lucide-react-native";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize, screenOptions } from "@/lib/themes";
import { HeaderRightButton as ToolsHeaderRight } from "./tools";
import { HeaderRightButton as CalendarHeaderRight } from "./calendar";
import { HeaderRightButton as StatisticsHeaderRight } from "./statistics";

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        ...screenOptions(theme),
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
          headerRight: () => <ToolsHeaderRight />,
        }}
      />
      <Tabs.Screen
        name="clients"
        options={{
          title: "Clients",
          tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
          headerTitleStyle: {
            color: theme.primary,
            fontFamily: fontFamilies.heading.bold,
            fontSize: fontSize["3xl"],
          },
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: "Calendar",
          tabBarIcon: ({ color, size }) => (
            <CalendarDays color={color} size={size} />
          ),
          headerRight: () => <CalendarHeaderRight />,
        }}
      />
      <Tabs.Screen
        name="statistics"
        options={{
          title: "Statistics",
          tabBarIcon: ({ color, size }) => (
            <ChartColumn color={color} size={size} />
          ),
          headerRight: () => <StatisticsHeaderRight />,
        }}
      />
    </Tabs>
  );
}
