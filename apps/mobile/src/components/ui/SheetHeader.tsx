import { X, type LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { makeStyles } from "@/lib/make-styles";
import { fontFamilies, fontSize } from "@/lib/themes";

type SheetAction = {
  label: string;
  icon: LucideIcon;
  text?: string;
  onPress: () => void;
  disabled?: boolean;
};

type SheetHeaderProps = {
  title: string;
  description?: string;
  closeButton?: Pick<SheetAction, "label" | "onPress">;
  buttons?: SheetAction[];
};

/** Uses a single-line title beside sheet actions and allows the title to wrap in an introductory header. */
export function SheetHeader({
  title,
  description,
  closeButton,
  buttons,
}: SheetHeaderProps) {
  const styles = useStyles();
  const hasActions = Boolean(closeButton || buttons?.length);
  return (
    <View
      style={[styles.container, hasActions ? styles.actionRow : styles.intro]}
    >
      {closeButton && <SheetActionButton icon={X} {...closeButton} />}
      <View style={styles.heading}>
        <Text
          header
          accessibilityRole="header"
          numberOfLines={hasActions ? 1 : undefined}
          style={[styles.title]}
        >
          {title}
        </Text>
        {description && <Text style={styles.description}>{description}</Text>}
      </View>
      {buttons?.map((button) => (
        <SheetActionButton key={button.label} {...button} />
      ))}
    </View>
  );
}

/** Renders an accessible sheet action, using a smaller icon when visible text accompanies it. */
function SheetActionButton({
  label,
  icon: Icon,
  text,
  onPress,
  disabled,
}: SheetAction) {
  const styles = useStyles();
  return (
    <Button
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      size="bare"
      variant="ghost"
      style={text ? styles.labeledButton : styles.button}
    >
      <Icon size={text ? 16 : 24} strokeWidth={2} color={styles.icon.color} />
      {text && <Text style={styles.buttonLabel}>{text}</Text>}
    </Button>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionRow: { minHeight: 56, paddingHorizontal: 10, gap: 8 },
  intro: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border,
  },
  button: { width: 44 },
  labeledButton: { minWidth: 58, flexDirection: "row", gap: 5 },
  buttonLabel: {
    color: theme.primary,
    fontFamily: fontFamilies.base.bold,
    fontSize: fontSize.xs,
    textTransform: "uppercase",
  },
  icon: { color: theme.primary },
  heading: { flex: 1, gap: 4 },
  title: {
    color: theme.foreground,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize.xl,
    textAlign: "center",
    includeFontPadding: true,
  },
  description: {
    color: theme.mutedForeground,
    fontSize: fontSize.md,
    textAlign: "center",
    lineHeight: 22,
  },
}));
