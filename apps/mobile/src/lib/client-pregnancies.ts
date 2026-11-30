import type { ClientRecord, PregnancyRecord } from "@/db/schema";

type DeliverySummary = Pick<
  PregnancyRecord,
  | "estimatedDeliveryDate"
  | "actualDeliveryDate"
  | "deliveryMethod"
  | "tearDegree"
>;

export type ClientWithPregnancySummary = ClientRecord &
  DeliverySummary & {
    gravida: number;
    parity: number;
  };

/** Derives existing client displays from non-archived pregnancies without storing duplicate clinical values. */
export function withPregnancySummary(
  client: ClientRecord,
  records: readonly PregnancyRecord[],
): ClientWithPregnancySummary {
  const pregnancies = records.filter(
    (record) => record.clientId === client.id && record.deletedAt === null,
  );
  const latest = [...pregnancies].sort((left, right) => {
    /** Orders recorded events by when they happened, using an estimate only when no event date is recorded. */
    const date = (record: PregnancyRecord) =>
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

  return {
    ...client,
    estimatedDeliveryDate: latest?.estimatedDeliveryDate ?? null,
    actualDeliveryDate: latest?.actualDeliveryDate ?? null,
    deliveryMethod: latest?.deliveryMethod ?? null,
    tearDegree: latest?.tearDegree ?? null,
    gravida: pregnancies.length,
    parity: pregnancies.filter(
      (record) =>
        record.actualDeliveryDate !== null ||
        record.outcome === "live_birth" ||
        record.outcome === "stillbirth",
    ).length,
  };
}
