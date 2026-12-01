import { calendarDayNumber, isoDateFromDay } from "@/lib/dates";

/** The single input being edited, including incomplete or invalid age text. */
export type DatingInput =
  | { field: "lmp" | "edd"; date: string }
  | { field: "age"; weeks: string; days: string };

type DatingResult =
  | {
      lmp: string;
      edd: string;
      conception: string;
      ageDays: number;
      errors?: never;
    }
  | {
      errors: Partial<Record<"lmp" | "edd" | "weeks" | "days", string>>;
      lmp?: never;
      edd?: never;
      conception?: never;
      ageDays?: never;
    };

const termDays = 280;

/** Derives pregnancy dates from one input. Today is the device's local ISO calendar date. */
export function calculatePregnancyDating(
  input: DatingInput,
  today: string,
): DatingResult | undefined {
  const currentDay = calendarDayNumber(today);
  let start: number;
  if (input.field === "age") {
    if (!input.weeks && !input.days) return;
    if (input.weeks && !/^\d+$/.test(input.weeks))
      return { errors: { weeks: "Enter a whole number of weeks." } };
    if (input.days && (!/^\d+$/.test(input.days) || Number(input.days) > 6))
      return { errors: { days: "Enter 0 to 6 days." } };
    start = currentDay - Number(input.weeks) * 7 - Number(input.days);
  } else {
    if (!input.date) return;
    start =
      calendarDayNumber(input.date) - (input.field === "edd" ? termDays : 0);
  }

  const lmp = isoDateFromDay(start);
  const edd = isoDateFromDay(start + termDays);
  if (!lmp || !edd) {
    const field = input.field === "age" ? "weeks" : input.field;
    return {
      errors: { [field]: "This value falls outside the supported date range." },
    };
  }
  return {
    lmp,
    edd,
    conception: isoDateFromDay(start + 14)!,
    ageDays: currentDay - start,
  };
}
