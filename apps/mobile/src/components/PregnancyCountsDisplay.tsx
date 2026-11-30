import { useLayoutEffect, useRef } from "react";
import { useNavigation } from "expo-router";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { makeStyles } from "@/lib/make-styles";
import { fontFamilies, fontSize } from "@/lib/themes";
import { showInfoToast } from "@/lib/toast";
import type { PregnancyCounts } from "@/lib/client-pregnancies";

/** Shows the derived totals and explains where to change the underlying records. */
export function PregnancyCountsDisplay({
  gravida,
  parity,
  onOpenPregnancies,
}: PregnancyCounts & { onOpenPregnancies?: () => void }) {
  const styles = useStyles();
  const navigation = useNavigation();
  const currentAction = useRef(onOpenPregnancies);
  // The global toast can outlive this screen or a change to its form.
  useLayoutEffect(() => {
    currentAction.current = onOpenPregnancies;
    return () => {
      currentAction.current = undefined;
    };
  }, [onOpenPregnancies]);
  return (
    <Button
      variant="ghost"
      size="bare"
      style={styles.button}
      accessibilityLabel={`Gravida ${gravida}, parity ${parity}`}
      onPress={() =>
        showInfoToast(
          "Update pregnancy records",
          onOpenPregnancies
            ? "Tap to open Pregnancies and update G and P."
            : "Open the Pregnancies tab to change G and P.",
          onOpenPregnancies
            ? () => {
                if (navigation.isFocused()) currentAction.current?.();
              }
            : undefined,
        )
      }
    >
      <Text style={styles.label}>Gravida &amp; parity</Text>
      <Text style={styles.value}>{`G${gravida} P${parity}`}</Text>
    </Button>
  );
}

const useStyles = makeStyles((theme) => ({
  button: { alignItems: "flex-start" },
  label: {
    color: theme.mutedForeground,
    fontFamily: fontFamilies.base.bold,
    fontSize: fontSize.xs,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  value: { color: theme.foreground, fontSize: fontSize.md, lineHeight: 21 },
}));
