import { faker } from "@faker-js/faker/locale/en_CA";

import {
  pregnancies,
  babySexes,
  bloodTypes,
  feedingTypes,
  type PregnancyRecord,
} from "../../src/db/schema";

import type { SeedDatabase } from ".";

type PregnancySeed = typeof pregnancies.$inferInsert;
type PregnancyHistory = Pick<
  PregnancyRecord,
  | "estimatedDeliveryDate"
  | "actualDeliveryDate"
  | "deliveryMethod"
  | "tearDegree"
  | "eventDate"
  | "outcome"
>;

/** Defines separate pregnancies for the client seed order, including ongoing care and historical outcomes. */
const histories: Partial<PregnancyHistory>[][] = [
  [],
  [],
  [
    {
      eventDate: "2022-05-12",
      actualDeliveryDate: "2022-05-12",
      outcome: "live_birth",
      deliveryMethod: "SVD",
    },
    { estimatedDeliveryDate: "2026-10-18" },
  ],
  [
    { eventDate: "2020-02-14", outcome: "miscarriage" },
    {
      eventDate: "2022-08-09",
      actualDeliveryDate: "2022-08-09",
      outcome: "live_birth",
      deliveryMethod: "SVD",
    },
    {
      estimatedDeliveryDate: "2026-06-05",
      actualDeliveryDate: "2026-06-02",
      eventDate: "2026-06-02",
      outcome: "live_birth",
      deliveryMethod: "SVD",
      tearDegree: 2,
    },
  ],
  [
    {
      estimatedDeliveryDate: "2026-04-27",
      actualDeliveryDate: "2026-04-20",
      eventDate: "2026-04-20",
      outcome: "live_birth",
      deliveryMethod: "C-Section",
    },
  ],
  [
    {
      eventDate: "2018-04-06",
      actualDeliveryDate: "2018-04-06",
      outcome: "live_birth",
      deliveryMethod: "SVD",
    },
    {
      eventDate: "2020-05-18",
      actualDeliveryDate: "2020-05-18",
      outcome: "stillbirth",
      deliveryMethod: "SVD",
    },
    { eventDate: "2023-01-21", outcome: "miscarriage" },
    { estimatedDeliveryDate: "2026-12-09" },
  ],
  [{ estimatedDeliveryDate: "2027-01-14" }],
  [
    {
      eventDate: "2021-09-08",
      actualDeliveryDate: "2021-09-08",
      outcome: "live_birth",
      deliveryMethod: "SVD",
    },
    {
      estimatedDeliveryDate: "2026-03-12",
      actualDeliveryDate: "2026-03-13",
      eventDate: "2026-03-13",
      outcome: "live_birth",
      deliveryMethod: "AVD",
      tearDegree: 3,
    },
  ],
];

/** Builds reproducible pregnancy histories with one optional baby's details per pregnancy. */
export function createPregnancySeedData(
  clientIds: readonly number[],
): PregnancySeed[] {
  faker.seed(20_260_917);
  return clientIds.flatMap((clientId, index) =>
    (histories[index] ?? []).map((history): PregnancySeed => {
      const liveBirth = history.outcome === "live_birth";
      const delivered = liveBirth || history.outcome === "stillbirth";
      const sex = delivered ? faker.helpers.arrayElement(babySexes) : null;
      // Ordering is deterministic and reflects the pregnancy history, not the reset time.
      const recordedDate = history.eventDate ?? "2026-09-01";
      return {
        clientId,
        fromCounts: false,
        estimatedDeliveryDate: history.estimatedDeliveryDate ?? null,
        actualDeliveryDate: history.actualDeliveryDate ?? null,
        deliveryMethod: history.deliveryMethod ?? null,
        tearDegree: history.tearDegree ?? null,
        eventDate: history.eventDate ?? null,
        outcome: history.outcome ?? null,
        name: delivered
          ? faker.person.firstName(
              sex === "unknown" || sex === null ? undefined : sex,
            )
          : null,
        sex,
        birthWeightGrams: delivered
          ? faker.number.int({ min: 500, max: 4500 })
          : null,
        gestationalAgeDays: delivered
          ? faker.number.int({ min: 140, max: 294 })
          : null,
        bloodType: liveBirth ? faker.helpers.arrayElement(bloodTypes) : null,
        feedingType: liveBirth
          ? faker.helpers.arrayElement(feedingTypes)
          : null,
        riskFactors: null,
        createdAt: `${recordedDate}T12:00:00.000Z`,
        updatedAt: `${recordedDate}T12:00:00.000Z`,
        deletedAt: null,
      };
    }),
  );
}

/** Inserts histories associated with the client IDs returned by the client seed. */
export async function seedPregnancies(
  db: SeedDatabase,
  clientIds: readonly number[],
): Promise<void> {
  const rows = createPregnancySeedData(clientIds);
  if (rows.length > 0) await db.insert(pregnancies).values(rows);
}
