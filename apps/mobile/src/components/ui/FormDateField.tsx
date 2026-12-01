import { useState } from "react";
import { Platform, View } from "react-native";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";

import { fromIsoDate, toIsoDate } from "@/lib/dates";
import { makeStyles } from "@/lib/make-styles";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize, radius } from "@/lib/themes";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

export type FormDateFieldProps = {
  label: string;
  variant?: "outline" | "filled";
  value?: string;
  onChange: (value: string | undefined) => void;
  error?: string;
  maximumDate?: Date;
  defaultDate?: Date;
  confirmInitialDate?: boolean;
  placeholder?: string;
  disabled?: boolean;
};

/** A nullable calendar-date field that presents the native date picker for the current platform. */
export function FormDateField({
  label,
  variant = "outline",
  value,
  onChange,
  error,
  maximumDate,
  defaultDate,
  confirmInitialDate = false,
  placeholder = "Not set",
  disabled = false,
}: FormDateFieldProps) {
  const styles = useStyles();
  const theme = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  const pickerDate = value ? fromIsoDate(value) : (defaultDate ?? new Date());

  /** Applies a date selected in the native picker. */
  function handleDateChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === "android") setIsOpen(false);
    if (event.type === "set" && selected) onChange(toIsoDate(selected));
  }

  /** Confirms the initially displayed date on iOS even when the user did not move the picker. */
  function confirmDate() {
    if (confirmInitialDate && !value) onChange(toIsoDate(pickerDate));
    setIsOpen(false);
  }

  const displayValue = value
    ? fromIsoDate(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : placeholder;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <Button
          accessibilityLabel={`${label}: ${displayValue}`}
          disabled={disabled}
          onPress={() => setIsOpen(true)}
          size="compact"
          style={[styles.button, variant === "filled" && styles.filled]}
          title={displayValue}
          variant="secondary"
        />
        {value && (
          <Button
            accessibilityLabel={`Clear ${label}`}
            disabled={disabled}
            onPress={() => {
              setIsOpen(false);
              onChange(undefined);
            }}
            size="compact"
            title="Clear"
            variant="ghost"
          />
        )}
      </View>
      {isOpen && (
        <View style={styles.picker}>
          <DateTimePicker
            accentColor={theme.primary}
            display={Platform.OS === "ios" ? "inline" : "default"}
            disabled={disabled}
            maximumDate={maximumDate}
            mode="date"
            onChange={handleDateChange}
            value={pickerDate}
          />
          {Platform.OS === "ios" && (
            <Button
              onPress={confirmDate}
              size="compact"
              title="Done"
              variant="ghost"
            />
          )}
        </View>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  field: {
    gap: 7,
  },
  label: {
    color: theme.foreground,
    fontFamily: fontFamilies.base.semiBold,
    fontSize: fontSize.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  button: {
    flex: 1,
    borderRadius: radius.xl,
  },
  filled: { backgroundColor: theme.input },
  picker: {
    overflow: "hidden",
    borderRadius: radius.xl,
    backgroundColor: theme.background,
  },
  error: {
    color: theme.destructive,
    fontSize: fontSize.sm,
  },
}));
