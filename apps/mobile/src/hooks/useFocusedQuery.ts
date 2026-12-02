import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

/** Refreshes a memoized query on focus or retry and discards results superseded by navigation or new inputs. */
export function useFocusedQuery<T>(load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    load: typeof load;
    attempt: number;
    data: T | null;
  }>();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      function finish(data: T | null) {
        if (active) setResult({ load, attempt, data });
      }
      load().then(finish, () => finish(null));
      return () => {
        active = false;
      };
    }, [load, attempt]),
  );

  return {
    data:
      result?.load === load && result.attempt === attempt
        ? result.data
        : undefined,
    retry: () => setAttempt((value) => value + 1),
  };
}
