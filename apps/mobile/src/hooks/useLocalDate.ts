import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { toIsoDate } from "@/lib/dates";

/** Tracks the device's local calendar date across midnight and app suspension. */
export function useLocalDate() {
  const [today, setToday] = useState(() => toIsoDate(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    /** Recomputes the next local midnight after a date or time-zone change. */
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setToday(toIsoDate(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, midnight.getTime() - now.getTime());
    }
    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return today;
}
