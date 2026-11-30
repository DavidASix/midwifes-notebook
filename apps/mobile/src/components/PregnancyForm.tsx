import { useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { Save, Trash2 } from "lucide-react-native";

import { Button } from "@/components/ui/Button";
import { FormChoiceGroup } from "@/components/ui/FormChoiceGroup";
import { FormDateField } from "@/components/ui/FormDateField";
import { FormDecimalField } from "@/components/ui/FormDecimalField";
import { FormIntegerField } from "@/components/ui/FormIntegerField";
import { FormTextField } from "@/components/ui/FormTextField";
import { Text } from "@/components/ui/Text";
import {
  pregnancyOutcomes,
  babySexes,
  bloodTypes,
  feedingTypes,
  deliveryMethods,
  tearDegrees,
} from "@/db/schema";
import {
  type PregnancyFormErrors,
  type PregnancyFormValues,
} from "@/lib/pregnancy-form";
import { gramsToPoundsOunces, poundsOuncesToGrams } from "@/lib/weight";
import {
  pregnancyOutcomeLabels,
  feedingTypeLabels,
  getEventDateLabel,
} from "@/lib/pregnancy-record";
import { makeStyles } from "@/lib/make-styles";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize, useFormBottomPadding } from "@/lib/themes";

type PregnancyFormProps = {
  mode: "create" | "edit";
  values: PregnancyFormValues;
  errors: PregnancyFormErrors;
  isSubmitting: boolean;
  isArchiving?: boolean;
  onChange: <K extends keyof PregnancyFormValues>(
    field: K,
    value: PregnancyFormValues[K],
  ) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onArchive?: () => void;
};

/** Groups related form controls under a shared section heading and divider. */
function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text header style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.sectionDivider} />
      <View style={styles.fields}>{children}</View>
    </View>
  );
}

/** Renders the shared create/edit pregnancy-record form with fixed actions. */
export function PregnancyForm({
  mode,
  values,
  errors,
  isSubmitting,
  isArchiving = false,
  onChange,
  onSubmit,
  onCancel,
  onArchive,
}: PregnancyFormProps) {
  // Hooks
  const styles = useStyles();
  const theme = useTheme();
  const footerBottomPadding = useFormBottomPadding(false);

  // Component state
  const [weightMode, setWeightMode] = useState<"grams" | "lb-oz">("grams");
  const [imperialWeight, setImperialWeight] = useState<{
    pounds: number | undefined;
    ounces: number | undefined;
  }>({ pounds: undefined, ounces: undefined });

  // Derived state
  const isPending = isSubmitting || isArchiving;

  /** Initializes imperial entry from grams only when switching units, preserving cleared fields while editing. */
  function selectImperialWeight() {
    if (weightMode === "lb-oz") return;
    setImperialWeight(
      values.birthWeightGrams === undefined
        ? { pounds: undefined, ounces: undefined }
        : gramsToPoundsOunces(values.birthWeightGrams),
    );
    setWeightMode("lb-oz");
  }

  /** Preserves independently cleared imperial inputs while updating the canonical weight in grams. */
  function changeImperialWeight(
    pounds: number | undefined,
    ounces: number | undefined,
  ) {
    setImperialWeight({ pounds, ounces });
    if (pounds === undefined && ounces === undefined) {
      onChange("birthWeightGrams", undefined);
      return;
    }
    onChange("birthWeightGrams", poundsOuncesToGrams(pounds ?? 0, ounces ?? 0));
  }

  return (
    <>
      <KeyboardAwareScrollView
        bottomOffset={12}
        contentContainerStyle={styles.content}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        style={styles.container}
      >
        <FormSection title="Pregnancy details">
          <FormDateField
            disabled={isPending}
            error={errors.estimatedDeliveryDate}
            label="Estimated delivery date"
            onChange={(value) => onChange("estimatedDeliveryDate", value)}
            value={values.estimatedDeliveryDate}
          />
          <FormDateField
            disabled={isPending}
            error={errors.actualDeliveryDate}
            label="Actual delivery date"
            maximumDate={new Date()}
            onChange={(value) => onChange("actualDeliveryDate", value)}
            value={values.actualDeliveryDate}
          />
          <FormChoiceGroup
            disabled={isPending}
            error={errors.deliveryMethod}
            label="Delivery method"
            onChange={(value) => onChange("deliveryMethod", value)}
            value={values.deliveryMethod}
            values={deliveryMethods}
          />
          <FormChoiceGroup
            disabled={isPending}
            error={errors.tearDegree}
            label="Tear degree"
            getLabel={(value) => `${value} degree`}
            onChange={(value) => onChange("tearDegree", value)}
            value={values.tearDegree}
            values={tearDegrees}
          />
        </FormSection>
        <FormSection title="Baby details">
          <FormTextField
            disabled={isPending}
            error={errors.name}
            label="Name"
            onChangeText={(value) => onChange("name", value)}
            placeholder="Optional name"
            value={values.name}
          />
          <FormChoiceGroup
            disabled={isPending}
            error={errors.outcome}
            getLabel={(value) => pregnancyOutcomeLabels[value]}
            label="Outcome"
            onChange={(value) => onChange("outcome", value)}
            value={values.outcome}
            values={pregnancyOutcomes}
          />
          <FormDateField
            disabled={isPending}
            error={errors.eventDate}
            label={getEventDateLabel(values.outcome ?? null)}
            maximumDate={new Date()}
            onChange={(value) => onChange("eventDate", value)}
            value={values.eventDate}
          />
          <FormChoiceGroup
            disabled={isPending}
            error={errors.sex}
            getLabel={(value) =>
              value === "male"
                ? "Male"
                : value === "female"
                  ? "Female"
                  : "Unknown"
            }
            label="Sex"
            onChange={(value) => onChange("sex", value)}
            value={values.sex}
            values={babySexes}
          />
        </FormSection>

        <FormSection title="Birth details">
          <View style={styles.modeRow}>
            <Button
              disabled={isPending}
              onPress={() => setWeightMode("grams")}
              size="compact"
              title="Grams"
              variant={weightMode === "grams" ? "primary" : "secondary"}
            />
            <Button
              disabled={isPending}
              onPress={selectImperialWeight}
              size="compact"
              title="lb / oz"
              variant={weightMode === "lb-oz" ? "primary" : "secondary"}
            />
          </View>
          {weightMode === "grams" ? (
            <FormIntegerField
              disabled={isPending}
              error={errors.birthWeightGrams}
              label="Weight (grams)"
              onChange={(value) => onChange("birthWeightGrams", value)}
              value={values.birthWeightGrams}
            />
          ) : (
            <View style={styles.splitFields}>
              <View style={styles.splitField}>
                <FormIntegerField
                  disabled={isPending}
                  error={errors.birthWeightGrams}
                  label="Pounds"
                  onChange={(value) =>
                    changeImperialWeight(value, imperialWeight.ounces)
                  }
                  value={imperialWeight.pounds}
                />
              </View>
              <View style={styles.splitField}>
                <FormDecimalField
                  disabled={isPending}
                  label="Ounces"
                  maximumExclusive={16}
                  onChange={(value) =>
                    changeImperialWeight(imperialWeight.pounds, value)
                  }
                  value={imperialWeight.ounces}
                />
              </View>
            </View>
          )}
          <View style={styles.splitFields}>
            <View style={styles.splitField}>
              <FormIntegerField
                disabled={isPending}
                error={errors.gestationalWeeks}
                label="Gestational weeks"
                onChange={(value) => onChange("gestationalWeeks", value)}
                value={values.gestationalWeeks}
              />
            </View>
            <View style={styles.splitField}>
              <FormIntegerField
                disabled={isPending}
                error={errors.gestationalDays}
                label="Days (0–6)"
                onChange={(value) => onChange("gestationalDays", value)}
                value={values.gestationalDays}
              />
            </View>
          </View>
        </FormSection>

        <FormSection title="Optional clinical details">
          <FormChoiceGroup
            disabled={isPending}
            error={errors.bloodType}
            label="Blood type"
            onChange={(value) => onChange("bloodType", value)}
            value={values.bloodType}
            values={bloodTypes}
          />
          <FormChoiceGroup
            disabled={isPending}
            error={errors.feedingType}
            getLabel={(value) => feedingTypeLabels[value]}
            label="Feeding type"
            onChange={(value) => onChange("feedingType", value)}
            value={values.feedingType}
            values={feedingTypes}
          />
          <FormTextField
            disabled={isPending}
            error={errors.riskFactors}
            label="Risk factors"
            multiline
            multilineMinHeight={100}
            onChangeText={(value) => onChange("riskFactors", value)}
            placeholder="Optional notes"
            value={values.riskFactors}
          />
        </FormSection>

        {mode === "edit" && onArchive && (
          <View style={styles.archiveSection}>
            <View style={styles.archiveCopy}>
              <Text style={styles.archiveTitle}>Delete Pregnancy Record</Text>
              <Text style={styles.archiveDescription}>
                This record will be hidden but remain stored locally.
              </Text>
            </View>
            <Button
              disabled={isPending}
              icon={<Trash2 color={theme.primaryForeground} size={16} />}
              onPress={onArchive}
              size="compact"
              title={isArchiving ? "Deleting…" : "Delete"}
              variant="destructive"
            />
          </View>
        )}
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: footerBottomPadding }]}>
        <Button
          disabled={isPending}
          onPress={onCancel}
          size="compact"
          style={styles.footerButton}
          title="Cancel"
          variant="secondary"
        />
        <Button
          disabled={isPending}
          icon={<Save color={theme.primaryForeground} size={17} />}
          onPress={onSubmit}
          size="compact"
          style={styles.footerButton}
          title={isSubmitting ? "Saving…" : "Save record"}
        />
      </View>
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { flex: 1 },
  content: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 28,
    gap: 24,
  },
  section: { gap: 8 },
  sectionTitle: {
    color: theme.primary,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize.xl,
  },
  sectionDivider: { height: 1, backgroundColor: theme.border },
  fields: { gap: 18, paddingTop: 4 },
  modeRow: { flexDirection: "row", gap: 8 },
  splitFields: { flexDirection: "row", gap: 12 },
  splitField: { flex: 1 },
  archiveSection: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: theme.destructive,
    borderRadius: 12,
  },
  archiveCopy: { flex: 1, gap: 4 },
  archiveTitle: {
    color: theme.foreground,
    fontFamily: fontFamilies.base.semiBold,
    fontSize: fontSize.md,
  },
  archiveDescription: {
    color: theme.mutedForeground,
    fontSize: fontSize.sm,
    lineHeight: 19,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: "row",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    backgroundColor: theme.background,
  },
  footerButton: { flex: 1 },
}));
