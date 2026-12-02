import { useCallback } from "react";
import { fetchCalendarEvents, type CalendarQuery } from "@/lib/calendar-events";
import { useFocusedQuery } from "./useFocusedQuery";

/** Reloads events for the selected calendar range and care scope. */
export function useCalendarEvents({
  startDate,
  endDate,
  careScope,
}: CalendarQuery) {
  const { data: events, retry } = useFocusedQuery(
    useCallback(
      () => fetchCalendarEvents({ startDate, endDate, careScope }),
      [startDate, endDate, careScope],
    ),
  );
  return { events, failed: events === null, retry };
}
