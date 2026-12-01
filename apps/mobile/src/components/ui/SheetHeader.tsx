import { Pencil, X } from "lucide-react-native";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { makeStyles } from "@/lib/make-styles";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize } from "@/lib/themes";

type SheetHeaderProps =
  | {
      variant: "details";
      title: string;
      onClose: () => void;
      onEdit?: () => void;
    }
  | { variant: "intro"; title: string; description: string }
  | { variant: "date"; title: string };

export function SheetHeader(props: SheetHeaderProps) {
  const styles = useStyles();
  const theme = useTheme();
  switch (props.variant) {
    case "date":
      return (
        <Text header accessibilityRole="header" style={styles.dateTitle}>
          {props.title}
        </Text>
      );
    case "intro":
      return (
        <View style={styles.intro}>
          <Text header style={styles.introTitle}>
            {props.title}
          </Text>
          <Text style={styles.introCopy}>{props.description}</Text>
        </View>
      );
    case "details":
      return (
        <View style={styles.header}>
          <Button
            accessibilityLabel="Close client details"
            onPress={props.onClose}
            size="bare"
            style={styles.headerButton}
            variant="ghost"
          >
            <X color={theme.primary} size={24} />
          </Button>
          <Text header numberOfLines={1} style={styles.title}>
            {props.title}
          </Text>
          <Button
            accessibilityLabel="Edit client"
            disabled={!props.onEdit}
            onPress={props.onEdit}
            size="bare"
            style={styles.editButton}
            variant="ghost"
          >
            <Pencil color={theme.primary} size={16} />
            <Text style={styles.editLabel}>Edit</Text>
          </Button>
        </View>
      );
  }
}

const useStyles = makeStyles((theme) => ({
  header: {
    minHeight: 56,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerButton: {
    width: 44,
  },
  title: {
    flex: 1,
    color: theme.foreground,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize.xl,
    textAlign: "center",
  },
  editButton: {
    width: 58,
    flexDirection: "row",
    gap: 5,
  },
  editLabel: {
    color: theme.primary,
    fontFamily: fontFamilies.base.bold,
    fontSize: fontSize.xs,
    textTransform: "uppercase",
  },
  intro: {
    paddingHorizontal: 4,
    gap: 5,
  },
  introTitle: {
    color: theme.primary,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize["2xl"],
  },
  introCopy: {
    color: theme.mutedForeground,
    fontSize: fontSize.md,
    lineHeight: 22,
  },
  dateTitle: { fontSize: 26, color: theme.primary },
}));
