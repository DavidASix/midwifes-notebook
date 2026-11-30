import { useState } from "react";
import { View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  HeartPulse,
  Phone,
  Save,
  Trash2,
  UserRound,
  UserRoundPlus,
  UsersRound,
} from "lucide-react-native";

import { bloodTypes, gbsStatuses, rhStatuses } from "@/db/schema";
import {
  type ClientFormErrors,
  type ClientFormValues,
} from "@/lib/client-form";
import { makeStyles } from "@/lib/make-styles";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize, useFormBottomPadding } from "@/lib/themes";

import { PregnancyCountsDisplay } from "@/components/PregnancyCountsDisplay";
import { Button } from "@/components/ui/Button";
import { BottomSheetKeyboardAwareScrollView } from "@/components/ui/BottomSheetKeyboardAwareScrollView";
import { FormChoiceGroup } from "@/components/ui/FormChoiceGroup";
import { FormDateField } from "@/components/ui/FormDateField";
import { FormIntegerField } from "@/components/ui/FormIntegerField";
import { FormTextField } from "@/components/ui/FormTextField";
import { Text } from "@/components/ui/Text";

type ClientFormProps = {
  onOpenPregnancies?: () => void;
  mode: "create" | "edit";
  presentation: "bottom-sheet" | "screen";
  values: ClientFormValues;
  errors: ClientFormErrors;
  isSubmitting: boolean;
  onChange: <K extends keyof ClientFormValues>(
    field: K,
    value: ClientFormValues[K],
  ) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onArchive?: () => void;
  isArchiving?: boolean;
};

/** Selects the keyboard-aware scroll primitive required by the form's route presentation. */
function FormScroll({
  children,
  presentation,
}: {
  children: React.ReactNode;
  presentation: ClientFormProps["presentation"];
}) {
  const styles = useStyles();
  const props = {
    bottomOffset: 12,
    contentContainerStyle: styles.content,
    keyboardDismissMode: "on-drag" as const,
    keyboardShouldPersistTaps: "handled" as const,
    style: styles.container,
  };

  return presentation === "bottom-sheet" ? (
    <BottomSheetKeyboardAwareScrollView {...props}>
      {children}
    </BottomSheetKeyboardAwareScrollView>
  ) : (
    <KeyboardAwareScrollView {...props}>{children}</KeyboardAwareScrollView>
  );
}

function FormSection({
  icon,
  title,
  description,
  children,
  collapsible = false,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  collapsible?: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const [isExpanded, setIsExpanded] = useState(!collapsible);
  const heading = (
    <>
      <View style={styles.sectionIcon}>{icon}</View>
      <View style={styles.sectionHeading}>
        <Text header style={styles.sectionTitle}>
          {title}
        </Text>
        <Text style={styles.sectionDescription}>{description}</Text>
      </View>
      {collapsible &&
        (isExpanded ? (
          <ChevronUp color={theme.primary} size={22} />
        ) : (
          <ChevronDown color={theme.primary} size={22} />
        ))}
    </>
  );

  return (
    <View style={[styles.section, collapsible && styles.collapsibleSection]}>
      {collapsible ? (
        <Button
          accessibilityLabel={`${isExpanded ? "Collapse" : "Expand"} ${title} section`}
          accessibilityState={{ expanded: isExpanded }}
          onPress={() => setIsExpanded((current) => !current)}
          size="bare"
          style={styles.sectionHeader}
          variant="ghost"
        >
          {heading}
        </Button>
      ) : (
        <View style={styles.sectionHeader}>{heading}</View>
      )}
      {isExpanded && <View style={styles.sectionFields}>{children}</View>}
    </View>
  );
}

/** Renders all editable client fields using controls matched to their stored data types. */
export function ClientForm({
  mode,
  presentation,
  values,
  errors,
  isSubmitting,
  onChange,
  onSubmit,
  onCancel,
  onArchive,
  onOpenPregnancies,
  isArchiving = false,
}: ClientFormProps) {
  const styles = useStyles();
  const theme = useTheme();
  const footerBottomPadding = useFormBottomPadding(
    presentation === "bottom-sheet",
  );
  const today = new Date();
  const typicalBirthDate = new Date(
    today.getFullYear() - 30,
    today.getMonth(),
    today.getDate(),
    12,
  );
  const isPending = isSubmitting || isArchiving;

  return (
    <>
      <FormScroll presentation={presentation}>
        {mode === "create" && (
          <View style={styles.intro}>
            <Text header style={styles.introTitle}>
              Begin with the essentials.
            </Text>
            <Text style={styles.introCopy}>
              Only a first and last name are required. Everything else can be
              added now or later.
            </Text>
          </View>
        )}

        <FormSection
          description="Names and ways to get in touch"
          icon={<UserRound color={theme.primary} size={20} />}
          title="Identity"
        >
          <View style={styles.twoColumnRow}>
            <View style={styles.column}>
              <FormTextField
                disabled={isPending}
                error={errors.firstName}
                label="First name"
                onChangeText={(value) => onChange("firstName", value)}
                placeholder="Amina"
                required
                value={values.firstName}
              />
            </View>
            <View style={styles.column}>
              <FormTextField
                disabled={isPending}
                error={errors.lastName}
                label="Last name"
                onChangeText={(value) => onChange("lastName", value)}
                placeholder="Yusuf"
                required
                value={values.lastName}
              />
            </View>
          </View>
          <View style={styles.twoColumnRow}>
            <View style={styles.column}>
              <FormTextField
                disabled={isPending}
                label="Middle name"
                onChangeText={(value) => onChange("middleName", value)}
                placeholder="Optional"
                value={values.middleName}
              />
            </View>
            <View style={styles.column}>
              <FormTextField
                disabled={isPending}
                label="Preferred name"
                onChangeText={(value) => onChange("preferredName", value)}
                placeholder="Optional"
                value={values.preferredName}
              />
            </View>
          </View>
          <FormTextField
            disabled={isPending}
            label="Address"
            multiline
            onChangeText={(value) => onChange("address", value)}
            placeholder="Street, city, province"
            value={values.address}
          />
          <FormTextField
            accessibilityLabel="Primary phone number"
            disabled={isPending}
            keyboardType="phone-pad"
            label="Primary phone"
            onChangeText={(value) => onChange("primaryPhone", value)}
            placeholder="(416) 555-0123"
            value={values.primaryPhone}
          />
          <View style={styles.divider} />
          <Text style={styles.subheading}>Age information</Text>
          <Text style={styles.helperText}>
            Choose a birth date, or enter an age only when the date is unknown.
          </Text>
          <FormDateField
            defaultDate={typicalBirthDate}
            disabled={isPending}
            error={errors.dateOfBirth}
            label="Date of birth"
            maximumDate={today}
            onChange={(value) => {
              onChange("dateOfBirth", value);
              if (value) onChange("age", undefined);
            }}
            value={values.dateOfBirth}
          />
          <FormIntegerField
            disabled={isPending}
            error={errors.age}
            label="Age, if birth date is unknown"
            onChange={(value) => {
              onChange("age", value);
              if (value !== undefined) onChange("dateOfBirth", undefined);
            }}
            placeholder="Not set"
            value={values.age}
          />
        </FormSection>

        <FormSection
          collapsible
          description="Client clinical details"
          icon={<HeartPulse color={theme.primary} size={20} />}
          title="Clinical"
        >
          {mode === "create" ? (
            <>
              <Text style={styles.helperText}>
                Enter the total pregnancies and deliveries. Saving updates the
                pregnancy history.
              </Text>
              <View style={styles.twoColumnRow}>
                <View style={styles.column}>
                  <FormIntegerField
                    label="G (gravida)"
                    value={values.gravida}
                    error={errors.gravida}
                    disabled={isPending}
                    placeholder="0"
                    onChange={(value) => onChange("gravida", value)}
                  />
                </View>
                <View style={styles.column}>
                  <FormIntegerField
                    label="P (parity)"
                    value={values.parity}
                    error={errors.parity}
                    disabled={isPending}
                    placeholder="0"
                    onChange={(value) => onChange("parity", value)}
                  />
                </View>
              </View>
            </>
          ) : (
            <PregnancyCountsDisplay
              onOpenPregnancies={onOpenPregnancies}
              gravida={values.gravida ?? 0}
              parity={values.parity ?? 0}
            />
          )}
          <FormChoiceGroup
            disabled={isPending}
            label="Blood type"
            onChange={(value) => onChange("bloodType", value)}
            value={values.bloodType}
            values={bloodTypes}
          />
          <View style={styles.twoColumnRow}>
            <View style={styles.column}>
              <FormChoiceGroup
                disabled={isPending}
                getLabel={(value) => (value === "+" ? "Positive" : "Negative")}
                label="Rh status"
                onChange={(value) => onChange("rhStatus", value)}
                value={values.rhStatus}
                values={rhStatuses}
              />
            </View>
            <View style={styles.column}>
              <FormChoiceGroup
                disabled={isPending}
                getLabel={(value) => (value === "+" ? "Positive" : "Negative")}
                label="GBS status"
                onChange={(value) => onChange("gbsStatus", value)}
                value={values.gbsStatus}
                values={gbsStatuses}
              />
            </View>
          </View>
          <FormTextField
            disabled={isPending}
            label="Risk factors"
            multiline
            onChangeText={(value) => onChange("riskFactors", value)}
            placeholder="Clinical considerations, history, or concerns"
            value={values.riskFactors}
          />
        </FormSection>

        <FormSection
          collapsible
          description="Partner or emergency-contact information"
          icon={<UsersRound color={theme.primary} size={20} />}
          title="Partner"
        >
          <FormTextField
            disabled={isPending}
            label="Partner name"
            onChangeText={(value) => onChange("partnerName", value)}
            placeholder="Full name"
            value={values.partnerName}
          />
          <FormTextField
            disabled={isPending}
            label="Relationship"
            onChangeText={(value) => onChange("partnerRelationship", value)}
            placeholder="Partner, spouse, support person…"
            value={values.partnerRelationship}
          />
          <View style={styles.phoneLabel}>
            <Phone color={theme.mutedForeground} size={16} />
            <Text style={styles.subheading}>Emergency contact</Text>
          </View>
          <FormTextField
            accessibilityLabel="Partner phone number"
            disabled={isPending}
            keyboardType="phone-pad"
            label="Partner phone"
            onChangeText={(value) => onChange("partnerPhone", value)}
            placeholder="(416) 555-0123"
            value={values.partnerPhone}
          />
          <FormChoiceGroup
            disabled={isPending}
            label="Partner blood type"
            onChange={(value) => onChange("partnerBloodType", value)}
            value={values.partnerBloodType}
            values={bloodTypes}
          />
        </FormSection>

        {mode === "edit" && onArchive && (
          <View style={styles.archiveSection}>
            <View style={styles.archiveCopy}>
              <Text style={styles.archiveTitle}>Delete Client</Text>
              <Text style={styles.archiveDescription}>
                This client will be hidden from the app and can be restored
                later.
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

        <View style={styles.privacyNote}>
          <View style={styles.privacyDivider} />
          <View style={styles.privacyContent}>
            <CalendarDays color={theme.secondary} size={18} />
            <Text style={styles.privacyText}>
              Client information stays encrypted on this device.
            </Text>
          </View>
        </View>
      </FormScroll>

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
          icon={
            mode === "create" ? (
              <UserRoundPlus color={theme.primaryForeground} size={17} />
            ) : (
              <Save color={theme.primaryForeground} size={17} />
            )
          }
          onPress={onSubmit}
          size="compact"
          style={styles.footerButton}
          title={
            isSubmitting
              ? mode === "create"
                ? "Adding client…"
                : "Saving…"
              : mode === "create"
                ? "Add client"
                : "Save changes"
          }
        />
      </View>
    </>
  );
}

const useStyles = makeStyles((theme) => ({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 26,
    gap: 16,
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
  section: {
    gap: 18,
  },
  collapsibleSection: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sectionIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: theme.accent,
  },
  sectionHeading: {
    flex: 1,
    gap: 1,
  },
  sectionTitle: {
    color: theme.foreground,
    fontFamily: fontFamilies.heading.bold,
    fontSize: fontSize.xl,
  },
  sectionDescription: {
    color: theme.mutedForeground,
    fontSize: fontSize.sm,
    lineHeight: 18,
  },
  sectionFields: {
    gap: 15,
  },
  twoColumnRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  column: {
    flex: 1,
    minWidth: 0,
  },
  divider: {
    height: 1,
    backgroundColor: theme.border,
  },
  subheading: {
    color: theme.foreground,
    fontFamily: fontFamilies.base.semiBold,
    fontSize: fontSize.sm,
  },
  helperText: {
    color: theme.mutedForeground,
    fontSize: fontSize.sm,
    lineHeight: 18,
  },
  phoneLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  privacyNote: {
    paddingTop: 4,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 14,
  },
  privacyDivider: {
    width: "100%",
    height: 1,
    backgroundColor: theme.border,
  },
  privacyContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  privacyText: {
    color: theme.mutedForeground,
    fontSize: fontSize.sm,
  },
  archiveSection: {
    marginTop: 4,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderWidth: 1,
    borderColor: theme.destructive,
    borderRadius: 12,
  },
  archiveCopy: {
    flex: 1,
    gap: 4,
  },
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
  footerButton: {
    flex: 1,
  },
}));
