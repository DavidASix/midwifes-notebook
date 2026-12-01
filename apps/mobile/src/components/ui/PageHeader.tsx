import {
  ArrowBigLeft,
  CalendarDays,
  type LucideIcon,
} from "lucide-react-native";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { makeStyles } from "@/lib/make-styles";

type HeaderAction = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
};

type PageHeaderProps = {
  title: string;
  dateLabel?: string;
  backButton?: Pick<HeaderAction, "onPress" | "disabled">;
  buttons?: HeaderAction[];
};

export function PageHeader({
  title,
  dateLabel,
  backButton,
  buttons,
}: PageHeaderProps) {
  const styles = useStyles();
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.container}>
      <View style={styles.card}>
        {backButton && (
          <HeaderButton icon={ArrowBigLeft} label="Back" {...backButton} />
        )}
        <View style={styles.heading}>
          {dateLabel && (
            <View style={styles.dateLine}>
              <CalendarDays size={15} color={styles.date.color} />
              <Text style={styles.date}>{dateLabel}</Text>
            </View>
          )}
          <Text header accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </View>
        {buttons?.map((button) => (
          <HeaderButton key={button.label} {...button} />
        ))}
      </View>
    </SafeAreaView>
  );
}

function HeaderButton({ label, icon: Icon, onPress, disabled }: HeaderAction) {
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
      <Icon size={24} color={styles.title.color} />
    </Button>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: theme.background,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: theme.primary,
  },
  heading: { flex: 1 },
  button: { width: 44 },
  dateLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 3,
  },
  date: { fontSize: 13, color: theme.primaryForeground },
  title: { fontSize: 38, color: theme.primaryForeground },
}));
