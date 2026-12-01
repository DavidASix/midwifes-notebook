import {
  CalendarDays,
  ArrowBigLeft,
  Search,
  UserRoundPlus,
} from "lucide-react-native";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { makeStyles } from "@/lib/make-styles";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize, type ColorTheme } from "@/lib/themes";

/** Shared title options for tab headers and native stack headers. */
export function pageOptions(
  theme: ColorTheme,
  title: "standard" | "accent" = "standard",
) {
  return {
    headerStyle: { backgroundColor: theme.background },
    headerTintColor: theme.primary,
    headerTitleStyle: {
      fontFamily: fontFamilies.heading.bold,
      fontSize: fontSize["3xl"],
      color: title === "accent" ? theme.primary : theme.foreground,
    },
    headerShadowVisible: true,
    contentStyle: { backgroundColor: theme.background },
    sceneStyle: { backgroundColor: theme.background },
  };
}

export function HeaderBackButton({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Button
      hitSlop={8}
      accessibilityLabel="Back"
      variant="ghost"
      size="bare"
      disabled={disabled}
      onPress={onPress}
    >
      <ArrowBigLeft color={theme.primary} size={28} />
    </Button>
  );
}

export function ClientHeaderActions({
  onSearch,
  onAdd,
}: {
  onSearch: () => void;
  onAdd: () => void;
}) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.headerActions}>
      <Button
        size="bare"
        variant="ghost"
        accessibilityLabel="Search clients"
        hitSlop={8}
        onPress={onSearch}
      >
        <Search color={theme.primary} size={25} />
      </Button>
      <Button
        size="bare"
        variant="ghost"
        accessibilityLabel="Add client"
        hitSlop={8}
        onPress={onAdd}
      >
        <UserRoundPlus color={theme.primary} size={26} />
      </Button>
    </View>
  );
}

export function SettingsHeaderButton({ onPress }: { onPress: () => void }) {
  const styles = useStyles();
  return (
    <Button
      variant="ghost"
      size="bare"
      accessibilityLabel="Settings"
      onPress={onPress}
      style={styles.settingsButton}
    >
      <Text style={styles.settingsIcon}>⚙</Text>
    </Button>
  );
}

export function ToolsHeader({
  title,
  dateLabel,
}: {
  title: string;
  dateLabel: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.hero}>
      <View style={styles.dateLine}>
        <CalendarDays size={15} color={styles.asOf.color} />
        <Text style={styles.asOf}>{dateLabel}</Text>
      </View>
      <Text header accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  headerActions: {
    paddingRight: 16,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  settingsButton: { paddingHorizontal: 16 },
  settingsIcon: { color: theme.primary, fontSize: 20 },
  hero: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: theme.primary,
  },
  dateLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  asOf: { fontSize: 13, color: theme.primaryForeground },
  title: { fontSize: 38, color: theme.primaryForeground },
}));
