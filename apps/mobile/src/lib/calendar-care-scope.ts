import { z } from "zod";

export const calendarCareScopeSchema = z.enum(["in-care", "all"]);
export type CalendarCareScope = z.infer<typeof calendarCareScopeSchema>;

const labels: Record<CalendarCareScope, string> = {
  "in-care": "In care",
  all: "All clients",
};

export const calendarCareOptions = calendarCareScopeSchema.options.map(
  (value) => ({
    value,
    label: labels[value],
  }),
);
