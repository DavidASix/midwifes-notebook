import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { createSelectSchema } from "drizzle-zod";
import { z } from "zod";

import { toIsoDate } from "@/lib/dates";

import { joinSqlValues } from "../utils";
import { clients, bloodTypes } from "./clients";
import { isoCalendarDateSchema, isoTimestampSchema } from "./shared";

const nonFutureCalendarDateSchema = isoCalendarDateSchema.refine(
  (value) => value <= toIsoDate(new Date()),
  "Event date cannot be in the future.",
);

export const babySexes = ["male", "female", "unknown"] as const;
export const feedingTypes = ["breast_milk", "formula", "combination"] as const;
export const pregnancyOutcomes = [
  "live_birth",
  "miscarriage",
  "stillbirth",
  "delivery_unspecified",
  "completed_unknown",
] as const;

export const deliveryMethods = ["SVD", "AVD", "C-Section"] as const;
export const tearDegrees = [1, 2, 3, 4] as const;

const tearDegreeSchema = z.literal(tearDegrees);

/**
 * One pregnancy per row, including details for a single baby.
 * Gravida and parity are to be derived by counting pregnancy records rather than stored on clients.
 * Twins and other multiple births are not supported yet, but may be supported in future.
 */
export const pregnancies = sqliteTable(
  "pregnancies",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    clientId: integer("client_id")
      .notNull()
      .references(() => clients.id),
    fromCounts: integer("from_counts", { mode: "boolean" })
      .notNull()
      .default(false),
    estimatedDeliveryDate: text("estimated_delivery_date"),
    actualDeliveryDate: text("actual_delivery_date"),
    deliveryMethod: text("delivery_method", { enum: deliveryMethods }),
    tearDegree: integer("tear_degree"),
    name: text("name"),
    sex: text("sex", { enum: babySexes }),
    eventDate: text("event_date"),
    birthWeightGrams: integer("birth_weight_grams"),
    gestationalAgeDays: integer("gestational_age_days"),
    bloodType: text("blood_type", { enum: bloodTypes }),
    feedingType: text("feeding_type", { enum: feedingTypes }),
    riskFactors: text("risk_factors"),
    outcome: text("outcome", { enum: pregnancyOutcomes }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    deletedAt: text("deleted_at"),
  },
  (table) => [
    index("pregnancies_client_id_idx").on(table.clientId),
    check(
      "pregnancies_delivery_method_check",
      sql`${table.deliveryMethod} IN (${sql.raw(joinSqlValues(deliveryMethods))})`,
    ),
    check(
      "pregnancies_tear_degree_check",
      sql`${table.tearDegree} IN (${sql.raw(joinSqlValues(tearDegrees))})`,
    ),
    check(
      "pregnancies_sex_check",
      sql`${table.sex} IN (${sql.raw(joinSqlValues(babySexes))})`,
    ),
    check(
      "pregnancies_blood_type_check",
      sql`${table.bloodType} IN (${sql.raw(joinSqlValues(bloodTypes))})`,
    ),
    check(
      "pregnancies_feeding_type_check",
      sql`${table.feedingType} IN (${sql.raw(joinSqlValues(feedingTypes))})`,
    ),
    check(
      "pregnancies_outcome_check",
      sql`${table.outcome} IN (${sql.raw(joinSqlValues(pregnancyOutcomes))})`,
    ),
    check(
      "pregnancies_birth_weight_check",
      sql`${table.birthWeightGrams} >= 0`,
    ),
    check(
      "pregnancies_gestational_age_check",
      sql`${table.gestationalAgeDays} >= 0`,
    ),
  ],
);

/** Validates a pregnancy row after it crosses the SQLite read boundary. */
export const pregnanciesSchema = createSelectSchema(pregnancies, {
  id: z.int().positive(),
  clientId: z.int().positive(),
  estimatedDeliveryDate: isoCalendarDateSchema.nullable(),
  actualDeliveryDate: isoCalendarDateSchema.nullable(),
  tearDegree: tearDegreeSchema.nullable(),
  eventDate: nonFutureCalendarDateSchema.nullable(),
  birthWeightGrams: z.int().nonnegative().nullable(),
  gestationalAgeDays: z.int().nonnegative().nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  deletedAt: isoTimestampSchema.nullable(),
});

export const pregnanciesRelations = relations(pregnancies, ({ one }) => ({
  client: one(clients, {
    fields: [pregnancies.clientId],
    references: [clients.id],
  }),
}));

export type PregnancyRecord = z.infer<typeof pregnanciesSchema>;
