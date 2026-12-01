import { stackHeaderOptions } from "@/components/ui/PageHeader";
import { Stack } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/Text";

export default function NotFound() {
  return (
    <View style={styles.container}>
      <Stack.Screen options={stackHeaderOptions("Not Found")} />
      <Text>Not Found</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
});
