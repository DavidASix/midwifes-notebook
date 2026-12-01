import { Settings } from "lucide-react-native";
import { router, Tabs } from "expo-router";
import { pageHeaderOptions } from "@/components/ui/PageHeader";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/Text";

export default function StatisticsScreen() {
  return (
    <View style={styles.container}>
      <Tabs.Screen
        options={pageHeaderOptions("Statistics", "By the numbers", [
          {
            label: "Settings",
            icon: Settings,
            onPress: () => router.push("/settings"),
          },
        ])}
      />
      <Text>Statistics</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});
