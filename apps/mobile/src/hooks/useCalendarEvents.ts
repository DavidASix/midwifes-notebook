import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  fetchCalendarEvents,
  type CalendarEvent,
  type CalendarQuery,
} from "@/lib/calendar-events";

type CalendarResult = { key: string; events: CalendarEvent[] | null };

/** Refreshes on focus and ignores reads superseded by a filter change or navigation. */
export function useCalendarEvents({
  startDate,
  endDate,
  careScope,
}: CalendarQuery) {
  const [result, setResult] = useState<CalendarResult>();
  const [attempt, setAttempt] = useState(0);
  const key = [startDate, endDate, careScope, attempt].join("/");
  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchCalendarEvents({ startDate, endDate, careScope }).then(
        (events) => {
          if (active) setResult({ key, events });
        },
        () => {
          if (active) setResult({ key, events: null });
        },
      );
      return () => {
        active = false;
      };
    }, [startDate, endDate, careScope, key]),
  );
  const current = result?.key === key ? result : undefined;
  return {
    events: current?.events,
    failed: current?.events === null,
    retry: () => setAttempt((value) => value + 1),
  };
}
