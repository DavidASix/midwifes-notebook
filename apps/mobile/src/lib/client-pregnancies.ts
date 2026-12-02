import type { ClientRecord, PregnancyRecord } from "@/db/schema";

type DeliverySummary = Pick<
  PregnancyRecord,
  | "estimatedDeliveryDate"
  | "actualDeliveryDate"
  | "deliveryMethod"
  | "tearDegree"
>;

export type PregnancyCounts = { gravida: number; parity: number };

export type ClientWithPregnancySummary = ClientRecord &
  DeliverySummary &
  PregnancyCounts;

/** Includes deliveries with a known date or delivery outcome in parity. */
export function countsTowardParity(
  record: Pick<PregnancyRecord, "actualDeliveryDate" | "outcome">,
) {
  return (
    record.actualDeliveryDate !== null ||
    record.outcome === "live_birth" ||
    record.outcome === "stillbirth" ||
    record.outcome === "delivery_unspecified"
  );
}

/** Identifies records without a closing outcome or event. */
export function isPregnancyOpen(
  record: Pick<PregnancyRecord, "actualDeliveryDate" | "eventDate" | "outcome">,
) {
  return (
    record.outcome === null &&
    record.actualDeliveryDate === null &&
    record.eventDate === null
  );
}

/** Selects the summary record from individually documented pregnancies by clinical date. */
export function summaryPregnancy<
  T extends Pick<
    PregnancyRecord,
    | "id"
    | "fromCounts"
    | "actualDeliveryDate"
    | "eventDate"
    | "estimatedDeliveryDate"
    | "createdAt"
  >,
>(records: readonly T[]) {
  return records
    .filter((record) => !record.fromCounts)
    .sort((left, right) => {
      /** Orders recorded events by when they happened, using an estimate only when no event date is recorded. */
      const date = (record: T) =>
        record.actualDeliveryDate ??
        record.eventDate ??
        record.estimatedDeliveryDate ??
        record.createdAt.slice(0, 10);
      return (
        date(right).localeCompare(date(left)) ||
        right.createdAt.localeCompare(left.createdAt) ||
        right.id - left.id
      );
    })[0];
}

type PregnancyStatusFields = Pick<
  PregnancyRecord,
  "estimatedDeliveryDate" | "actualDeliveryDate" | "eventDate" | "outcome"
>;

/** Checks whether the selected summary pregnancy is open and has a due date. */
export function isCurrentPregnancy(
  record: PregnancyStatusFields | undefined,
): record is PregnancyStatusFields & { estimatedDeliveryDate: string } {
  return Boolean(record?.estimatedDeliveryDate && isPregnancyOpen(record));
}

/** A documented pregnancy needs an estimate to identify it as current on its card. */
export function currentPregnancy(records: readonly PregnancyRecord[]) {
  const record = summaryPregnancy(records);
  if (isCurrentPregnancy(record)) return record;
}

/** Derives existing client displays from non-archived pregnancies without storing duplicate clinical values. */
export function withPregnancySummary(
  client: ClientRecord,
  records: readonly PregnancyRecord[],
): ClientWithPregnancySummary {
  const pregnancies = records.filter(
    (record) => record.clientId === client.id && record.deletedAt === null,
  );
  const latest = summaryPregnancy(pregnancies);

  return {
    ...client,
    estimatedDeliveryDate: latest?.estimatedDeliveryDate ?? null,
    actualDeliveryDate: latest?.actualDeliveryDate ?? null,
    deliveryMethod: latest?.deliveryMethod ?? null,
    tearDegree: latest?.tearDegree ?? null,
    gravida: pregnancies.length,
    parity: pregnancies.filter(countsTowardParity).length,
  };
}
