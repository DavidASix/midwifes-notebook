import { router } from "expo-router";
import { ChevronLeft, type LucideIcon } from "lucide-react-native";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { fontFamilies } from "@/lib/themes";
import { makeStyles } from "@/lib/make-styles";

type HeaderAction = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
};

type PageHeaderProps = {
  title: string;
  label?: string;
  backButton?: Pick<HeaderAction, "onPress" | "disabled">;
  buttons?: HeaderAction[];
};

/** Configures a tab to show the shared header with optional context and trailing actions. */
export function pageHeaderOptions(
  title: string,
  label?: string,
  buttons?: HeaderAction[],
) {
  return {
    headerShown: true,
    header: () => <PageHeader title={title} label={label} buttons={buttons} />,
  };
}

/**
 * Configures a stack screen to show the shared header and navigate back by default.
 * @param backButton Override the back action or disable it while work is pending.
 * @param label Optional context displayed above the title.
 */
export function stackHeaderOptions(
  title: string,
  backButton: NonNullable<PageHeaderProps["backButton"]> = {
    onPress: () => router.back(),
  },
  label?: string,
) {
  return {
    title,
    headerShown: true,
    header: () => (
      <PageHeader title={title} label={label} backButton={backButton} />
    ),
  };
}

/** Renders page chrome within the safe area and reserves the tab label line while context loads. */
export function PageHeader({
  title,
  label,
  backButton,
  buttons,
}: PageHeaderProps) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const { top, left, right } = useSafeAreaInsets();
  // Reserve the label and title space on every page, including at larger text sizes.
  const height = 28 + Math.ceil(60 * Math.max(1, fontScale));
  return (
    <View
      style={[
        styles.safeArea,
        { paddingTop: top, paddingLeft: left, paddingRight: right },
      ]}
    >
      <View style={[styles.container, { height }]}>
        {backButton && (
          <HeaderButton
            icon={ChevronLeft}
            strokeWidth={2}
            label="Back"
            {...backButton}
          />
        )}
        <View style={styles.heading}>
          {(!backButton || label) && (
            <Text
              accessible={Boolean(label)}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.label}
            >
              {label ?? " "}
            </Text>
          )}
          <Text
            header
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityRole="header"
            style={styles.title}
          >
            {title}
          </Text>
        </View>
        {buttons?.map((button) => (
          <HeaderButton key={button.label} {...button} />
        ))}
      </View>
    </View>
  );
}

/** Gives each icon-only page action an accessible label and a 44-point touch target. */
function HeaderButton({
  label,
  icon: Icon,
  onPress,
  disabled,
  strokeWidth = 2,
}: HeaderAction & { strokeWidth?: number }) {
  const styles = useStyles();
  return (
    <Button
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      size="bare"
      variant="ghost"
      style={styles.button}
    >
      <Icon size={24} strokeWidth={strokeWidth} color={styles.icon.color} />
    </Button>
  );
}

const useStyles = makeStyles((theme) => ({
  safeArea: { backgroundColor: theme.background },
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.border,
  },
  heading: { flex: 1, gap: 4 },
  button: { width: 44 },
  icon: { color: theme.primary },
  label: {
    includeFontPadding: false,
    fontSize: 13,
    color: theme.mutedForeground,
  },
  title: {
    fontFamily: fontFamilies.heading.bold,
    fontSize: 32,
    includeFontPadding: false,
    color: theme.foreground,
  },
}));
