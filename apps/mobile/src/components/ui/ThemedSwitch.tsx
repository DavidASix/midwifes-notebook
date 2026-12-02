import { Switch, type SwitchProps } from "react-native";
import { useTheme } from "@/lib/theme-context";

/** Keeps both ends of the native switch visible against the active surface. */
export function ThemedSwitch(props: SwitchProps) {
  const theme = useTheme();
  return (
    <Switch
      {...props}
      trackColor={{ false: theme.switchTrackOff, true: theme.secondary }}
      thumbColor={theme.secondaryForeground}
      ios_backgroundColor={theme.switchTrackOff}
      style={[props.style, props.disabled && { opacity: 0.72 }]}
    />
  );
}
