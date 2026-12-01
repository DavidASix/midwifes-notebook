import { useLayoutEffect, useRef, useState } from "react";
import { I18nManager, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { makeStyles } from "@/lib/make-styles";
import { fontSize } from "@/lib/themes";

type SegmentedControlProps<T extends string> = {
  accessibilityLabel: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** Slides one highlight between content-sized options, including when the parent changes the selection. */
export function SegmentedControl<T extends string>({
  accessibilityLabel,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  // Hooks
  const styles = useStyles();

  // Measured option widths
  const [widths, setWidths] = useState<Partial<Record<T, number>>>({});

  // Highlight animation
  const start = useSharedValue(0);
  const width = useSharedValue(0);
  const initialized = useRef(false);

  // Derived selection geometry
  const index = options.findIndex((option) => option.value === value);
  const preceding = options.slice(0, index);
  const offset = preceding.every((option) => widths[option.value] !== undefined)
    ? preceding.reduce((sum, option) => sum + (widths[option.value] ?? 0), 2)
    : undefined;
  const selectedWidth = widths[value];

  useLayoutEffect(() => {
    if (index < 0 || offset === undefined || selectedWidth === undefined)
      return;
    const position = I18nManager.isRTL ? -offset : offset;
    start.value = initialized.current
      ? withTiming(position, { duration: 160 })
      : position;
    width.value = initialized.current
      ? withTiming(selectedWidth, { duration: 160 })
      : selectedWidth;
    initialized.current = true;
  }, [index, offset, selectedWidth, start, width]);
  const highlightStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: start.value }],
    width: width.value,
  }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.control}
    >
      <View pointerEvents="none" style={styles.track} />
      <Animated.View
        pointerEvents="none"
        style={[styles.highlight, highlightStyle]}
      />
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <View
            key={option.value}
            onLayout={({ nativeEvent }) => {
              const measured = nativeEvent.layout.width;
              setWidths((current) =>
                current[option.value] === measured
                  ? current
                  : { ...current, [option.value]: measured },
              );
            }}
          >
            <Button
              size="bare"
              variant="ghost"
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
              style={styles.option}
              onPress={() => {
                if (!selected) onChange(option.value);
              }}
            >
              <Text style={[styles.label, selected && styles.selected]}>
                {option.label}
              </Text>
            </Button>
          </View>
        );
      })}
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  control: { flexDirection: "row", alignSelf: "center", paddingHorizontal: 2 },
  track: {
    position: "absolute",
    top: 5,
    bottom: 5,
    start: 0,
    end: 0,
    borderRadius: 99,
    backgroundColor: theme.muted,
  },
  highlight: {
    start: 0,
    position: "absolute",
    top: 7,
    bottom: 7,
    borderRadius: 99,
    backgroundColor: theme.primary,
  },
  option: { minWidth: 44, paddingHorizontal: 14, paddingVertical: 10 },
  label: { fontSize: fontSize.sm, color: theme.foreground },
  selected: { color: theme.primaryForeground },
}));
