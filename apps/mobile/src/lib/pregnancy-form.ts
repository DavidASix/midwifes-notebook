import { z } from "zod";

import {
  pregnancies,
  pregnancyOutcomes,
  babySexes,
  bloodTypes,
  feedingTypes,
  deliveryMethods,
  tearDegrees,
  type PregnancyRecord,
} from "@/db/schema";
import { toIsoDate } from "@/lib/dates";

const optionalTrimmedText = z.string().trim().optional();
const optionalWholeNumber = z.int().nonnegative().optional();

const pregnancyFormSchema = z
  .object({
    estimatedDeliveryDate: z.iso.date().optional(),
    actualDeliveryDate: z.iso.date().optional(),
    deliveryMethod: z.enum(deliveryMethods).optional(),
    tearDegree: z.literal(tearDegrees).optional(),
    name: optionalTrimmedText,
    sex: z.enum(babySexes).optional(),
    outcome: z.enum(pregnancyOutcomes).optional(),
    eventDate: z.iso.date().optional(),
    birthWeightGrams: optionalWholeNumber,
    gestationalWeeks: optionalWholeNumber,
    gestationalDays: z
      .int()
      .min(0, "Days must be from 0 to 6.")
      .max(6, "Days must be from 0 to 6.")
      .optional(),
    bloodType: z.enum(bloodTypes).optional(),
    feedingType: z.enum(feedingTypes).optional(),
    riskFactors: optionalTrimmedText,
  })
  .superRefine((values, context) => {
    if (
      values.actualDeliveryDate &&
      values.actualDeliveryDate > toIsoDate(new Date())
    ) {
      context.addIssue({
        code: "custom",
        path: ["actualDeliveryDate"],
        message: "Delivery date cannot be in the future.",
      });
    }
    if (values.eventDate && values.eventDate > toIsoDate(new Date())) {
      context.addIssue({
        code: "custom",
        path: ["eventDate"],
        message: "Event date cannot be in the future.",
      });
    }
  });

export type PregnancyFormValues = z.input<typeof pregnancyFormSchema>;
export type PregnancyFormErrors = Partial<
  Record<keyof PregnancyFormValues, string>
>;

export const initialPregnancyFormValues: PregnancyFormValues = {
  estimatedDeliveryDate: undefined,
  actualDeliveryDate: undefined,
  deliveryMethod: undefined,
  tearDegree: undefined,
  name: "",
  sex: undefined,
  outcome: undefined,
  eventDate: undefined,
  birthWeightGrams: undefined,
  gestationalWeeks: undefined,
  gestationalDays: undefined,
  bloodType: undefined,
  feedingType: undefined,
  riskFactors: "",
};

type PregnancyMutationData = Pick<
  typeof pregnancies.$inferInsert,
  | "estimatedDeliveryDate"
  | "actualDeliveryDate"
  | "deliveryMethod"
  | "tearDegree"
  | "name"
  | "sex"
  | "outcome"
  | "eventDate"
  | "birthWeightGrams"
  | "gestationalAgeDays"
  | "bloodType"
  | "feedingType"
  | "riskFactors"
>;

export type PregnancyInsertResult =
  | { success: true; data: PregnancyMutationData & { clientId: number } }
  | { success: false; errors: PregnancyFormErrors };
export type PregnancyUpdateResult =
  | { success: true; data: PregnancyMutationData }
  | { success: false; errors: PregnancyFormErrors };

/** Maps validation issues to the form fields that need correction. */
function getErrors(error: z.ZodError): PregnancyFormErrors {
  return Object.fromEntries(
    error.issues.map((issue) => [issue.path[0], issue.message]),
  );
}

function nullable(value: string | undefined): string | null {
  return value || null;
}

/** Normalizes cleared fields to SQL null and combines gestational weeks and days for storage. */
function toMutationData(
  values: z.output<typeof pregnancyFormSchema>,
): PregnancyMutationData {
  const hasGestationalAge =
    values.gestationalWeeks !== undefined ||
    values.gestationalDays !== undefined;
  return {
    estimatedDeliveryDate: values.estimatedDeliveryDate ?? null,
    actualDeliveryDate: values.actualDeliveryDate ?? null,
    deliveryMethod: values.deliveryMethod ?? null,
    tearDegree: values.tearDegree ?? null,
    name: nullable(values.name),
    sex: values.sex ?? null,
    outcome: values.outcome ?? null,
    eventDate: values.eventDate ?? null,
    birthWeightGrams: values.birthWeightGrams ?? null,
    gestationalAgeDays: hasGestationalAge
      ? (values.gestationalWeeks ?? 0) * 7 + (values.gestationalDays ?? 0)
      : null,
    bloodType: values.bloodType ?? null,
    feedingType: values.feedingType ?? null,
    riskFactors: nullable(values.riskFactors),
  };
}

/** Validates pregnancy input and produces a normalized insert for one client. */
export function buildPregnancyInsert(
  clientId: number,
  values: PregnancyFormValues,
): PregnancyInsertResult {
  const parsedClientId = z.int().positive().safeParse(clientId);
  const parsed = pregnancyFormSchema.safeParse(values);
  if (!parsedClientId.success || !parsed.success) {
    return {
      success: false,
      errors: parsed.success ? {} : getErrors(parsed.error),
    };
  }
  return {
    success: true,
    data: { clientId: parsedClientId.data, ...toMutationData(parsed.data) },
  };
}

/** Validates pregnancy edits and explicitly clears every omitted optional value. */
export function buildPregnancyUpdate(
  values: PregnancyFormValues,
): PregnancyUpdateResult {
  const parsed = pregnancyFormSchema.safeParse(values);
  return parsed.success
    ? { success: true, data: toMutationData(parsed.data) }
    : { success: false, errors: getErrors(parsed.error) };
}

/** Converts a persisted pregnancy row to the editable weeks-and-days form model. */
export function pregnancyToFormValues(
  pregnancy: PregnancyRecord,
): PregnancyFormValues {
  return {
    estimatedDeliveryDate: pregnancy.estimatedDeliveryDate ?? undefined,
    actualDeliveryDate: pregnancy.actualDeliveryDate ?? undefined,
    deliveryMethod: pregnancy.deliveryMethod ?? undefined,
    tearDegree: pregnancy.tearDegree ?? undefined,
    name: pregnancy.name ?? "",
    sex: pregnancy.sex ?? undefined,
    outcome: pregnancy.outcome ?? undefined,
    eventDate: pregnancy.eventDate ?? undefined,
    birthWeightGrams: pregnancy.birthWeightGrams ?? undefined,
    gestationalWeeks:
      pregnancy.gestationalAgeDays == null
        ? undefined
        : Math.floor(pregnancy.gestationalAgeDays / 7),
    gestationalDays:
      pregnancy.gestationalAgeDays == null
        ? undefined
        : pregnancy.gestationalAgeDays % 7,
    bloodType: pregnancy.bloodType ?? undefined,
    feedingType: pregnancy.feedingType ?? undefined,
    riskFactors: pregnancy.riskFactors ?? "",
  };
}
