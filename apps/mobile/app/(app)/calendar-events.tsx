import { SheetHeader } from "@/components/ui/SheetHeader";
import { z } from "zod";
import { View } from "react-native";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarRequestState } from "@/components/CalendarRequestState";
import { Button } from "@/components/ui/Button";
import { SlideUpScreen } from "@/components/ui/SlideUpScreen";
import { StateView } from "@/components/ui/StateView";
import { Text } from "@/components/ui/Text";
import { isoCalendarDateSchema } from "@/db/schema";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import { useSlideUpScreen } from "@/hooks/useSlideUpScreen";
import { calendarCareScopeSchema } from "@/lib/calendar-care-scope";
import { fromIsoDate } from "@/lib/dates";
import { makeStyles } from "@/lib/make-styles";

const eventRoute = z.object({
  date: isoCalendarDateSchema,
  careScope: calendarCareScopeSchema,
  eventId: z.string().min(1).optional(),
});

/** Resolves a calendar date and optional event ID to a route-backed detail sheet. */
export default function CalendarEventSheet() {
  const params = eventRoute.safeParse(useLocalSearchParams());
  const sheet = useSlideUpScreen();
  const styles = useStyles();
  return (
    <SlideUpScreen controller={sheet}>
      {params.success ? (
        <EventDetails {...params.data} />
      ) : (
        <StateView message="Invalid calendar date." />
      )}
      <View style={styles.footer}>
        <Button
          variant="secondary"
          title="Close"
          onPress={sheet.requestDismiss}
        />
      </View>
    </SlideUpScreen>
  );
}

/** Lists the events on a day, limited to the selected event when opened from Agenda. */
function EventDetails({
  date,
  careScope,
  eventId,
}: z.infer<typeof eventRoute>) {
  const styles = useStyles();
  const { events, failed, retry } = useCalendarEvents({
    startDate: date,
    endDate: date,
    careScope,
  });
  if (!events)
    return (
      <CalendarRequestState
        loadingMessage="Loading events…"
        failed={failed}
        retry={retry}
      />
    );
  const selected = eventId
    ? events.filter((event) => event.id === eventId)
    : events;
  return (
    <BottomSheetScrollView>
      <SheetHeader
        title={fromIsoDate(date).toLocaleDateString(undefined, {
          dateStyle: "full",
        })}
        description={`${events.length} ${events.length === 1 ? "event" : "events"} on this day`}
      />
      <View style={styles.content}>
        {selected.length === 0 && <Text>No events to show for this date.</Text>}
        {selected.map((event) => (
          <View key={event.id} style={styles.event}>
            <Text header style={styles.name}>
              {event.clientName}
            </Text>
            <Text>{event.label}</Text>
            <View style={styles.links}>
              <Button
                title="View client"
                size="compact"
                variant="secondary"
                onPress={() => router.push(`/clients/${event.clientId}`)}
              />
              {event.pregnancyId && (
                <Button
                  title="View pregnancy"
                  size="compact"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: "/clients/[id]",
                      params: {
                        id: event.clientId,
                        tab: "pregnancies",
                        pregnancyId: event.pregnancyId,
                      },
                    })
                  }
                />
              )}
            </View>
          </View>
        ))}
      </View>
    </BottomSheetScrollView>
  );
}
const useStyles = makeStyles((theme) => ({
  content: { padding: 20 },
  name: { fontSize: 21 },
  event: {
    paddingVertical: 16,
    gap: 5,
    borderBottomWidth: 1,
    borderColor: theme.border,
  },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  footer: { padding: 12 },
}));
