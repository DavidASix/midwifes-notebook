import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  clients,
  clientsSchema,
  pregnancies,
  pregnanciesSchema,
  type PregnancyRecord,
} from "@/db/schema";
import type { CalendarCareScope } from "./calendar-care-scope";
import { getClientFullName } from "./client-detail";
import { isPregnancyOpen, summaryPregnancy } from "./client-pregnancies";
import { getEventDateLabel } from "./pregnancy-record";

export type CalendarQuery = {
  startDate: string;
  endDate: string;
  careScope: CalendarCareScope;
};

export const calendarMarkerColors = {
  birthday: "mutedForeground",
  delivery: "primary",
  outcome: "foreground",
  estimate: "secondary",
} as const;

export type CalendarEvent = {
  id: string;
  date: string;
  kind: keyof typeof calendarMarkerColors;
  label: string;
  clientName: string;
  clientId: number;
  pregnancyId?: number;
};

const clientFields = {
  id: true,
  firstName: true,
  middleName: true,
  lastName: true,
  dateOfBirth: true,
} as const;
const pregnancyFields = {
  id: true,
  fromCounts: true,
  actualDeliveryDate: true,
  eventDate: true,
  estimatedDeliveryDate: true,
  createdAt: true,
  outcome: true,
} as const;
const calendarClient = clientsSchema.pick(clientFields).extend({
  pregnancies: pregnanciesSchema.pick(pregnancyFields).array(),
});

/** Selects the clinical date and its matching calendar description together. */
function pregnancyEventDetails(
  pregnancy: Pick<
    PregnancyRecord,
    "actualDeliveryDate" | "eventDate" | "estimatedDeliveryDate" | "outcome"
  >,
): Pick<CalendarEvent, "date" | "kind" | "label"> | undefined {
  if (pregnancy.actualDeliveryDate) {
    return {
      date: pregnancy.actualDeliveryDate,
      kind: "delivery",
      label: "Actual delivery",
    };
  }
  if (pregnancy.eventDate) {
    return {
      date: pregnancy.eventDate,
      kind: "outcome",
      label: getEventDateLabel(pregnancy.outcome),
    };
  }
  if (pregnancy.estimatedDeliveryDate && isPregnancyOpen(pregnancy)) {
    return {
      date: pregnancy.estimatedDeliveryDate,
      kind: "estimate",
      label: "Estimated due date",
    };
  }
}

/** Collects date sources into one chronological feed shared by calendar, agenda and detail routes. */
export async function fetchCalendarEvents({
  startDate,
  endDate,
  careScope,
}: CalendarQuery): Promise<CalendarEvent[]> {
  const rows = await getDb().query.clients.findMany({
    columns: clientFields,
    where: and(
      isNull(clients.deletedAt),
      careScope === "in-care" ? eq(clients.isActive, 1) : undefined,
    ),
    orderBy: [clients.lastName, clients.firstName, clients.id],
    with: {
      pregnancies: {
        columns: pregnancyFields,
        where: isNull(pregnancies.deletedAt),
      },
    },
  });
  const events: CalendarEvent[] = [];
  for (const row of rows) {
    const parsed = calendarClient.safeParse(row);
    if (!parsed.success) throw new Error("Invalid calendar record");
    const client = parsed.data;
    const owner = {
      clientId: client.id,
      clientName: getClientFullName(client),
    };
    const clientEvents: CalendarEvent[] = [];
    const pregnancy = summaryPregnancy(client.pregnancies);
    if (pregnancy) {
      const details = pregnancyEventDetails(pregnancy);
      if (details && details.date >= startDate && details.date <= endDate) {
        clientEvents.push({
          ...owner,
          id: `pregnancy-${pregnancy.id}`,
          pregnancyId: pregnancy.id,
          ...details,
        });
      }
    }
    if (client.dateOfBirth) {
      const monthDay = client.dateOfBirth.slice(5);
      const firstYear = Math.max(
        Number(startDate.slice(0, 4)),
        Number(client.dateOfBirth.slice(0, 4)),
      );
      for (let year = firstYear; year <= Number(endDate.slice(0, 4)); year++) {
        const leapYear =
          year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const day = monthDay === "02-29" && !leapYear ? "02-28" : monthDay;
        const date = `${String(year).padStart(4, "0")}-${day}`;
        if (date >= startDate && date <= endDate) {
          clientEvents.push({
            ...owner,
            id: `birthday-${client.id}-${year}`,
            kind: "birthday",
            label: "Client birthday",
            date,
          });
        }
      }
    }
    events.push(...clientEvents.sort((a, b) => a.id.localeCompare(b.id)));
  }
  // Stable date sorting preserves the client name and event ID order for each day.
  return events.sort((a, b) => a.date.localeCompare(b.date));
}
