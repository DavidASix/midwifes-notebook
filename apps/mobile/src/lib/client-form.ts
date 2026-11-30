import { z } from "zod";

import { clients, clientsSchema } from "@/db/schema";
import type { PregnancyCounts } from "./client-pregnancies";
import { toIsoDate } from "./dates";

const optionalIntegerSchema = z
  .number({ error: "Enter a whole number." })
  .int("Enter a whole number.")
  .positive("Enter a positive number.")
  .optional();

const optionalDateSchema = z.iso
  .date({ error: "Enter a valid date." })
  .optional();

const clientUpdateSchema = clientsSchema.omit({
  id: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
});

const clientFormFieldsSchema = clientUpdateSchema
  .partial()
  .extend({
    firstName: z
      .string({ error: "First name is required." })
      .trim()
      .min(1, "First name is required."),
    lastName: z
      .string({ error: "Last name is required." })
      .trim()
      .min(1, "Last name is required."),
    gravida: z.int().nonnegative().optional(),
    parity: z.int().nonnegative().optional(),
    dateOfBirth: optionalDateSchema,
    age: optionalIntegerSchema,
  })
  .superRefine((values, context) => {
    if ((values.parity ?? 0) > (values.gravida ?? 0)) {
      context.addIssue({
        code: "custom",
        path: ["parity"],
        message: "P cannot exceed G.",
      });
    }
    const todayIso = toIsoDate(new Date());
    if (values.dateOfBirth && values.age !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["age"],
        message: "Use either date of birth or age, not both.",
      });
    }
    if (values.dateOfBirth && values.dateOfBirth > todayIso) {
      context.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Date of birth cannot be in the future.",
      });
    }
  });

type ClientFormSchemaInput = z.input<typeof clientFormFieldsSchema>;

export type ClientFormValues = {
  [Field in keyof ClientFormSchemaInput]?: Exclude<
    ClientFormSchemaInput[Field],
    null
  >;
};

export type ClientFormErrors = Partial<Record<keyof ClientFormValues, string>>;

export const initialClientFormValues: ClientFormValues = {};

type ClientFormResult<T> =
  | { success: true; data: T; counts: PregnancyCounts }
  | { success: false; errors: ClientFormErrors };

export type ClientUpdate = z.infer<typeof clientUpdateSchema>;

const editableClientFields = clientUpdateSchema.keyof().options;

/** Validates form decisions and produces a database-ready client insert without blank nullable values. */
export function buildClientInsert(
  values: ClientFormValues,
): ClientFormResult<typeof clients.$inferInsert> {
  const result = clientFormFieldsSchema.safeParse(values);
  if (result.success) {
    const { gravida = 0, parity = 0, ...data } = result.data;
    return { success: true, data, counts: { gravida, parity } };
  }

  const errors: ClientFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof ClientFormValues | undefined;
    if (field !== undefined && errors[field] === undefined) {
      errors[field] = issue.message;
    }
  }
  return { success: false, errors };
}

/** Converts a persisted client into form values while keeping nullable controls unset. */
export function clientToFormValues(
  client: z.infer<typeof clientsSchema>,
): ClientFormValues {
  return Object.fromEntries(
    editableClientFields.map((field) => [field, client[field] ?? undefined]),
  ) as ClientFormValues;
}

/** Validates an edit and explicitly clears every omitted nullable form field in SQLite. */
export function buildClientUpdate(
  values: ClientFormValues,
): ClientFormResult<ClientUpdate> {
  const result = buildClientInsert(values);
  if (!result.success) return result;

  return {
    success: true,
    counts: result.counts,
    data: Object.fromEntries(
      editableClientFields.map((field) => [field, result.data[field] ?? null]),
    ) as ClientUpdate,
  };
}
