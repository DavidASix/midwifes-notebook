import { ActivityIndicator } from "react-native";

import { StateView } from "@/components/ui/StateView";

/** Render while calendar events are unavailable. Shows a loading indicator while fetching and offers a retry on failure. */
export function CalendarRequestState({
  loadingMessage,
  failed,
  retry,
}: {
  loadingMessage: string;
  failed: boolean;
  retry: () => void;
}) {
  if (failed) {
    return (
      <StateView
        message="Couldn’t load calendar events."
        actionLabel="Retry"
        action={retry}
      />
    );
  }
  return (
    <StateView message={loadingMessage}>
      <ActivityIndicator />
    </StateView>
  );
}
