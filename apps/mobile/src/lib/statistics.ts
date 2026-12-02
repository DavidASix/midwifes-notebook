import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  clients,
  clientsSchema,
  deliveryMethods,
  pregnancies,
  pregnanciesSchema,
} from "@/db/schema";
import { deriveClientStatus } from "./client-list";
import { isCurrentPregnancy, summaryPregnancy } from "./client-pregnancies";
import { calendarDayNumber } from "./dates";

const clientFields = { id: true, isActive: true, createdAt: true } as const;
const pregnancyFields = {
  id: true,
  fromCounts: true,
  actualDeliveryDate: true,
  estimatedDeliveryDate: true,
  eventDate: true,
  createdAt: true,
  deliveryMethod: true,
  outcome: true,
  sex: true,
  birthWeightGrams: true,
} as const;
const rowsSchema = clientsSchema
  .pick(clientFields)
  .extend({ pregnancies: pregnanciesSchema.pick(pregnancyFields).array() })
  .array();

/** Reads the active notebook in one query, including historical deliveries of out-of-care clients. */
export async function fetchStatistics(today: string) {
  const rows = await getDb().query.clients.findMany({
    columns: clientFields,
    where: isNull(clients.deletedAt),
    with: {
      pregnancies: {
        columns: pregnancyFields,
        where: and(
          isNull(pregnancies.deletedAt),
          eq(pregnancies.fromCounts, false),
        ),
      },
    },
  });
  const parsed = rowsSchema.safeParse(rows);
  if (!parsed.success) throw new Error("Could not read statistics.");
  return summarize(parsed.data, today);
}

/** Counts clients once and uses each documented delivery independently for measures with available data. */
function summarize(rows: z.infer<typeof rowsSchema>, today: string) {
  const methods = Object.fromEntries(
    deliveryMethods.map((method) => [method, 0]),
  ) as Record<(typeof deliveryMethods)[number], number>;
  const sexes = { female: 0, male: 0 };
  const weights: number[] = [];
  let deliveries = 0,
    pairedDates = 0,
    difference = 0,
    onDueDate = 0;
  for (const client of rows) {
    for (const pregnancy of client.pregnancies) {
      if (
        pregnancy.outcome !== "live_birth" &&
        pregnancy.outcome !== "delivery_unspecified"
      )
        continue;
      deliveries++;
      if (pregnancy.deliveryMethod) methods[pregnancy.deliveryMethod]++;
      if (pregnancy.sex === "female" || pregnancy.sex === "male")
        sexes[pregnancy.sex]++;
      if (pregnancy.birthWeightGrams !== null)
        weights.push(pregnancy.birthWeightGrams);
      if (pregnancy.actualDeliveryDate && pregnancy.estimatedDeliveryDate) {
        const days =
          calendarDayNumber(pregnancy.actualDeliveryDate) -
          calendarDayNumber(pregnancy.estimatedDeliveryDate);
        pairedDates++;
        difference += days;
        if (days === 0) onDueDate++;
      }
    }
  }
  let added = 0,
    prenatal = 0,
    postpartum = 0,
    due = 0;
  let nextDue: string | null = null;
  const todayNumber = calendarDayNumber(today);
  for (const client of rows) {
    if (new Date(client.createdAt).getFullYear() === Number(today.slice(0, 4)))
      added++;
    const latest = summaryPregnancy(client.pregnancies);
    const status = deriveClientStatus({
      isActive: client.isActive,
      actualDeliveryDate: latest?.actualDeliveryDate ?? null,
    });
    if (status === "out-of-care") continue;
    if (status === "prenatal") prenatal++;
    else postpartum++;
    if (!isCurrentPregnancy(latest)) continue;
    const remaining =
      calendarDayNumber(latest.estimatedDeliveryDate) - todayNumber;
    if (remaining >= 0 && remaining < 30) {
      due++;
      if (!nextDue || latest.estimatedDeliveryDate < nextDue)
        nextDue = latest.estimatedDeliveryDate;
    }
  }
  weights.sort((a, b) => a - b);
  const middle = Math.floor(weights.length / 2);
  const median = weights.length
    ? (weights[middle] + weights[Math.floor((weights.length - 1) / 2)]) / 2
    : null;
  return {
    total: rows.length,
    added,
    prenatal,
    postpartum,
    due,
    nextDue,
    deliveries,
    methods,
    sexes,
    pairedDates,
    onDueDate,
    average: pairedDates
      ? Math.sign(difference) * Math.round(Math.abs(difference) / pairedDates)
      : null,
    median,
    weightCount: weights.length,
  };
}

export type Statistics = Awaited<ReturnType<typeof fetchStatistics>>;

/** Keeps a single sign for a duration spanning weeks and days. */
export function formatDifference(days: number | null) {
  if (days === null) return "—";
  if (!days) return "0d";
  const weeks = Math.floor(Math.abs(days) / 7);
  const rest = Math.abs(days) % 7;
  return (
    (days < 0 ? "−" : "+") +
    [weeks && weeks + "w", rest && rest + "d"].filter(Boolean).join(" ")
  );
}
