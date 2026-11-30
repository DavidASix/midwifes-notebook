import type { PregnancyRecord } from "@/db/schema";
import { isPregnancyOpen } from "./client-pregnancies";

const revisions = new Map<number, number>();

/** Returns the current change revision for one client's pregnancy records. */
export function getPregnancyRecordsRevision(clientId: number): number {
  return revisions.get(clientId) ?? 0;
}

/** Marks one client's pregnancy records stale after a successful mutation. */
export function markPregnancyRecordsChanged(clientId: number): void {
  revisions.set(clientId, getPregnancyRecordsRevision(clientId) + 1);
}

/** Displays stored total gestational days as whole weeks and remaining days. */
export function formatGestationalAge(totalDays: number): string {
  const weeks = Math.floor(totalDays / 7);
  const days = totalDays % 7;
  return `${weeks} ${weeks === 1 ? "week" : "weeks"}, ${days} ${days === 1 ? "day" : "days"}`;
}

/** Chooses birth, loss, or neutral date copy from the recorded outcome. */
export function getEventDateLabel(
  outcome: PregnancyRecord["outcome"],
): "Birth date" | "Loss date" | "Event date" {
  if (outcome === "live_birth") return "Birth date";
  if (outcome === "miscarriage" || outcome === "stillbirth") {
    return "Loss date";
  }
  return "Event date";
}

/** Derives calendar age only for a live birth with a recorded event date. */
export function getBabyAgeInDays(
  pregnancy: Pick<PregnancyRecord, "outcome" | "eventDate">,
  today = new Date(),
): number | null {
  if (pregnancy.outcome !== "live_birth" || !pregnancy.eventDate) return null;
  const [year, month, day] = pregnancy.eventDate.split("-").map(Number);
  const eventDate = Date.UTC(year, month - 1, day);
  const currentDate = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return Math.max(0, Math.floor((currentDate - eventDate) / 86_400_000));
}

export const pregnancyOutcomeLabels: Record<
  NonNullable<PregnancyRecord["outcome"]>,
  string
> = {
  live_birth: "Live birth",
  miscarriage: "Miscarriage",
  stillbirth: "Stillbirth",
  completed_unknown: "Completed, outcome unknown",
  delivery_unspecified: "Delivery, outcome unknown",
};

/** Labels an open record as current only when supported by the client history. */
export function formatPregnancyStatus(
  pregnancy: PregnancyRecord,
  isCurrent: boolean,
) {
  if (isCurrent) return "Current pregnancy";
  return isPregnancyOpen(pregnancy) ? "Status unconfirmed" : "Completed";
}

/** Formats the recorded outcome for the pregnancy card. */
export function formatPregnancyOutcome(outcome: PregnancyRecord["outcome"]) {
  if (outcome === null) return "Not specified";
  if (outcome === "completed_unknown") return "Unknown";
  return pregnancyOutcomeLabels[outcome];
}

export const feedingTypeLabels: Record<
  NonNullable<PregnancyRecord["feedingType"]>,
  string
> = {
  breast_milk: "Breast milk",
  formula: "Formula",
  combination: "Combination",
};
