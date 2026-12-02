import { pageHeaderOptions } from "@/components/ui/PageHeader";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  I18nManager,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewToken,
} from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { router, Tabs } from "expo-router";
import {
  AgendaList,
  CalendarList,
  CalendarProvider,
  type CalendarListProps,
  type DateData,
} from "react-native-calendars";
import BasicDay from "react-native-calendars/src/calendar/day/basic";
import { CalendarRequestState } from "@/components/CalendarRequestState";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StateView } from "@/components/ui/StateView";
import { Text } from "@/components/ui/Text";
import { useLocalDate } from "@/hooks/useLocalDate";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import {
  calendarMarkerColors,
  type CalendarEvent,
} from "@/lib/calendar-events";
import {
  calendarCareOptions,
  type CalendarCareScope,
} from "@/lib/calendar-care-scope";
import { fromIsoDate, toIsoDate } from "@/lib/dates";
import { makeStyles } from "@/lib/make-styles";
import { useTheme } from "@/lib/theme-context";
import { fontFamilies, fontSize } from "@/lib/themes";

const monthRange = 50;
const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
function monthNumber(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

const tabGap = 28;
const views = ["Calendar", "Agenda"] as const;
type CalendarView = (typeof views)[number];

/** Finds the first event date on or after the browsing date, or the last event date if browsing beyond the list. */
function agendaDateFor(sections: { title: string }[], date: string) {
  return (
    sections.find(({ title }) => title >= date)?.title ?? sections.at(-1)?.title
  );
}

/** Covers a pane while its list moves to a new date. */
function CalendarPane({
  children,
  loading,
  message,
}: {
  children: React.ReactNode;
  loading: boolean;
  message: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.pane}>
      <View
        style={styles.pane}
        accessibilityElementsHidden={loading}
        importantForAccessibility={loading ? "no-hide-descendants" : "auto"}
      >
        {children}
      </View>
      {loading && (
        <View style={styles.paneLoading}>
          <StateView message={message}>
            <ActivityIndicator />
          </StateView>
        </View>
      )}
    </View>
  );
}

/** Exposes a day as a button only when it opens an event sheet. */
function CalendarDay({
  date,
  ...props
}: Omit<React.ComponentProps<typeof BasicDay>, "date"> & { date?: DateData }) {
  const styles = useStyles();
  if (props.marking?.dots?.length) {
    return <BasicDay {...props} date={date?.dateString} />;
  }
  return (
    <View style={styles.day}>
      <Text
        accessibilityLabel={props.accessibilityLabel}
        allowFontScaling={false}
        style={[
          styles.dayNumber,
          props.state === "today" && styles.todayNumber,
        ]}
      >
        {props.children}
      </Text>
    </View>
  );
}

/** Starts the list at the requested month and covers it until the first grid lays out. */
function MonthList({
  today,
  current,
  jumpPending,
  ...props
}: CalendarListProps & {
  today: string;
  current: string;
  jumpPending: boolean;
}) {
  const [isReady, setIsReady] = useState(false);
  const onHeaderLayout = useCallback(() => setIsReady(true), []);
  const [initialMonth] = useState(() => monthNumber(current));
  const offset = initialMonth - monthNumber(today);
  return (
    <CalendarPane loading={jumpPending || !isReady} message="Loading calendar…">
      <CalendarList
        {...props}
        current={current}
        pastScrollRange={monthRange + offset}
        futureScrollRange={monthRange - offset}
        onHeaderLayout={onHeaderLayout}
      />
    </CalendarPane>
  );
}

/** Presents two views of the same local event feed and retains the browsing date between them. */
export default function CalendarScreen() {
  // Hooks
  const styles = useStyles();
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();

  // Component state
  const [pageWidth, setPageWidth] = useState(width);
  const today = useLocalDate();
  const [mode, setMode] = useState<CalendarView>("Calendar");
  const [careScope, setCareScope] = useState<CalendarCareScope>("in-care");
  const [anchor, setAnchor] = useState(today);
  const [calendarRevision, setCalendarRevision] = useState(0);
  const [calendarJumpPending, setCalendarJumpPending] = useState(false);
  const [agendaAnchor, setAgendaAnchor] = useState(today);
  const [agendaJumpDate, setAgendaJumpDate] = useState<string>();
  const [visibleAgendaDates, setVisibleAgendaDates] = useState<string[]>([]);
  const [agendaHeight, setAgendaHeight] = useState(0);
  const [agendaAtEnd, setAgendaAtEnd] = useState(false);

  // Pager refs
  const activeMode = useRef<CalendarView>("Calendar");
  const browsingDate = useRef(today);
  const visibleCalendarMonth = useRef(monthNumber(today));
  const pager = useRef<ScrollView>(null);

  // Pager animation
  const isRTL = I18nManager.isRTL;
  const reverseOffsets = Platform.OS === "android" && isRTL;
  const progress = useSharedValue(0);
  const calendarTabWidth = useSharedValue(0);
  const agendaTabWidth = useSharedValue(0);
  const underlineStyle = useAnimatedStyle(() => ({
    width:
      calendarTabWidth.value +
      (agendaTabWidth.value - calendarTabWidth.value) * progress.value,
    transform: [
      {
        translateX:
          (isRTL ? -1 : 1) * (calendarTabWidth.value + tabGap) * progress.value,
      },
    ],
  }));
  const calendarLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      progress.value,
      [0, 1],
      [theme.primary, theme.mutedForeground],
    ),
  }));
  const agendaLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      progress.value,
      [0, 1],
      [theme.mutedForeground, theme.primary],
    ),
  }));

  // Calendar and agenda data
  const { startDate, endDate } = useMemo(() => {
    const date = fromIsoDate(today);
    return {
      startDate: toIsoDate(
        new Date(date.getFullYear(), date.getMonth() - monthRange, 1),
      ),
      endDate: toIsoDate(
        new Date(date.getFullYear(), date.getMonth() + monthRange + 1, 0),
      ),
    };
  }, [today]);
  useLayoutEffect(() => {
    const date = browsingDate.current;
    const clampedDate =
      date < startDate ? startDate : date > endDate ? endDate : date;
    browsingDate.current = clampedDate;
    visibleCalendarMonth.current = monthNumber(clampedDate);
    setAnchor(clampedDate);
    setCalendarJumpPending(false);
    setAgendaAnchor(clampedDate);
    setAgendaJumpDate(undefined);
    setVisibleAgendaDates([]);
    setAgendaAtEnd(false);
  }, [startDate, endDate]);
  const { events, failed, retry } = useCalendarEvents({
    startDate,
    endDate,
    careScope,
  });
  const currentMonth = today.slice(0, 7);
  const headerLabel = useMemo(() => {
    if (!events) return undefined;
    const count = events.filter((event) =>
      event.date.startsWith(currentMonth),
    ).length;
    const month = fromIsoDate(currentMonth + "-01").toLocaleDateString(
      undefined,
      { month: "long" },
    );
    return `${count} ${count === 1 ? "Event" : "Events"} in ${month}`;
  }, [events, currentMonth]);
  const sections = useMemo(() => {
    const days = new Map<string, CalendarEvent[]>();
    for (const event of events ?? []) {
      const group = days.get(event.date);
      if (group) group.push(event);
      else days.set(event.date, [event]);
    }
    return Array.from(days, ([title, data]) => ({ title, data }));
  }, [events]);
  const markedDates = useMemo(() => {
    const marks: NonNullable<CalendarListProps["markedDates"]> = {};
    for (const { title, data } of sections) {
      marks[title] = {
        dots: Array.from(new Set(data.map((event) => event.kind)), (kind) => ({
          key: kind,
          color: theme[calendarMarkerColors[kind]],
        })),
        accessibilityLabel: `${data.length} ${data.length === 1 ? "event" : "events"}`,
      };
    }
    return marks;
  }, [sections, theme]);
  // SectionList includes a header and a zero-height footer for each section.
  // Known offsets let AgendaList jump directly to dates outside its render window.
  const rowHeight = Math.ceil(62 * Math.max(1, fontScale));
  const headerHeight = Math.ceil(36 * Math.max(1, fontScale));
  const { layouts, agendaOffsets, agendaContentHeight } = useMemo(() => {
    let offset = 0;
    const agendaOffsets = new Map<string, number>();
    const layouts = sections.flatMap(({ title, data }) => {
      agendaOffsets.set(title, offset);
      return [headerHeight, ...data.map(() => rowHeight), 0].map((length) => {
        const layout = { length, offset };
        offset += length;
        return layout;
      });
    });
    return { layouts, agendaOffsets, agendaContentHeight: offset };
  }, [sections, headerHeight, rowHeight]);
  const agendaDate = agendaDateFor(sections, anchor);
  const nextAgendaDate = agendaDateFor(sections, agendaAnchor);
  /** Checks whether the target leads the viewport or is visible where the list ends before it can reach the top. */
  const isAgendaDateReady = useCallback(
    (date: string) => {
      if (date === visibleAgendaDates[0]) return true;
      const maxOffset = Math.max(0, agendaContentHeight - agendaHeight);
      return (
        agendaHeight > 0 &&
        (agendaAtEnd || maxOffset === 0) &&
        (agendaOffsets.get(date) ?? -1) >= maxOffset &&
        visibleAgendaDates.includes(date)
      );
    },
    [
      agendaAtEnd,
      agendaContentHeight,
      agendaHeight,
      agendaOffsets,
      visibleAgendaDates,
    ],
  );
  const agendaJumpReady =
    agendaJumpDate !== undefined && isAgendaDateReady(agendaJumpDate);
  useLayoutEffect(() => {
    if (agendaJumpReady) setAgendaJumpDate(undefined);
  }, [agendaJumpReady]);
  const isAgendaLoading =
    mode === "Calendar"
      ? nextAgendaDate !== undefined && !isAgendaDateReady(nextAgendaDate)
      : agendaJumpDate !== undefined && !agendaJumpReady;

  /** Tracks when Agenda reaches its scroll limit so the last sections can finish loading. */
  const onAgendaScroll = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
      setAgendaAtEnd(
        contentOffset.y + layoutMeasurement.height >= contentSize.height - 1,
      );
    },
    [],
  );

  /** Records visible dates in list order, combining section headers and event rows for the same day. */
  const onAgendaViewabilityChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const dates = Array.from(
        new Set<string>(
          viewableItems.map(({ item }) => item.date ?? item.title),
        ),
      );
      setVisibleAgendaDates((previous) =>
        dates.length === previous.length &&
        dates.every((date, index) => date === previous[index])
          ? previous
          : dates,
      );
    },
    [],
  );
  const calendarTheme = {
    calendarBackground: theme.background,
    backgroundColor: theme.background,
    dayTextColor: theme.foreground,
    monthTextColor: theme.primary,
    todayTextColor: theme.secondary,
    textDayFontFamily: fontFamilies.base.regular,
    textDisabledColor: theme.mutedForeground,
    textSectionTitleColor: theme.mutedForeground,
    textMonthFontFamily: fontFamilies.heading.bold,
    textMonthFontSize: 23,
  };
  /** Commits the pane switch and sends the destination list to the date the user was browsing. */
  const selectView = useCallback(
    (view: CalendarView) => {
      if (activeMode.current === view) return;
      const date = browsingDate.current;
      setAnchor(date);
      if (view === "Calendar") setAgendaAnchor(date);
      if (
        view === "Calendar" &&
        monthNumber(date) !== visibleCalendarMonth.current
      ) {
        visibleCalendarMonth.current = monthNumber(date);
        setCalendarRevision((revision) => revision + 1);
      }
      const destination =
        view === "Agenda" ? agendaDateFor(sections, date) : undefined;
      setAgendaJumpDate(
        destination && !isAgendaDateReady(destination)
          ? destination
          : undefined,
      );
      setCalendarJumpPending(false);
      activeMode.current = view;
      setMode(view);
    },
    [sections, isAgendaDateReady],
  );

  // Programmatic scrolls and finger swipes both report offsets, even when Android
  // omits momentum-end. Update the date and page semantics after the slide.
  const onPageScroll = useAnimatedScrollHandler((event) => {
    const previous = progress.value;
    // Android reports physical offsets from the left edge in both layout directions.
    const x = reverseOffsets
      ? pageWidth - event.contentOffset.x
      : event.contentOffset.x;
    const next = x < 1 ? 0 : x >= pageWidth - 1 ? 1 : x / pageWidth;
    progress.value = next;
    if (next !== previous && (next === 0 || next === 1)) {
      scheduleOnRN(selectView, next === 0 ? "Calendar" : "Agenda");
    }
  });

  /** Saves the active pane’s browsing date and prepares the other pane for a possible jump. */
  const updateBrowsingDate = useCallback((date: string) => {
    browsingDate.current = date;
    if (activeMode.current === "Agenda") {
      setCalendarJumpPending(
        monthNumber(date) !== visibleCalendarMonth.current,
      );
    } else {
      setAgendaAnchor(date);
    }
  }, []);

  /** Opens the whole day from Calendar or the specified event from Agenda. */
  function openDate(date: string, eventId?: string) {
    updateBrowsingDate(date);
    router.push({
      pathname: "/calendar-events",
      params: { date, careScope, ...(eventId && { eventId }) },
    });
  }

  /** Shows the shared request state before rendering the selected page’s content. */
  function renderPage(view: CalendarView) {
    if (!events)
      return (
        <CalendarRequestState
          loadingMessage="Loading calendar…"
          failed={failed}
          retry={retry}
        />
      );
    if (view === "Calendar")
      return (
        <MonthList
          calendarWidth={pageWidth}
          today={today}
          key={`${theme.background}/${calendarRevision}`}
          current={anchor}
          jumpPending={calendarJumpPending}
          dayComponent={CalendarDay}
          markingType="multi-dot"
          markedDates={markedDates}
          theme={calendarTheme}
          onVisibleMonthsChange={(months) => {
            const visible = months[0]?.dateString;
            if (!visible) return;
            visibleCalendarMonth.current = monthNumber(visible);
            if (activeMode.current === "Agenda") {
              setCalendarJumpPending(
                monthNumber(browsingDate.current) !==
                  visibleCalendarMonth.current,
              );
              return;
            }
            if (visible.slice(0, 7) !== browsingDate.current.slice(0, 7))
              updateBrowsingDate(visible.slice(0, 7) + "-01");
          }}
          onDayPress={({ dateString }) => {
            if (markedDates[dateString]) openDate(dateString);
          }}
        />
      );
    if (!agendaDate)
      return <StateView message="No calendar events for these clients." />;
    return (
      <CalendarPane loading={isAgendaLoading} message="Loading agenda…">
        <CalendarProvider
          date={agendaDate}
          onDateChanged={(date) => {
            if (activeMode.current === "Agenda") updateBrowsingDate(date);
          }}
        >
          <AgendaList
            sections={sections}
            onViewableItemsChanged={onAgendaViewabilityChanged}
            onLayout={(event) =>
              setAgendaHeight(event.nativeEvent.layout.height)
            }
            onScroll={onAgendaScroll}
            scrollEventThrottle={16}
            scrollToNextEvent
            keyExtractor={(item: CalendarEvent) => item.id}
            getItemLayout={(_, index) => ({ ...layouts[index], index })}
            renderSectionHeader={(title) => (
              <View style={[styles.section, { height: headerHeight }]}>
                <Text>{dateFormatter.format(fromIsoDate(String(title)))}</Text>
              </View>
            )}
            renderItem={({ item }: { item: CalendarEvent }) => (
              <Button
                variant="ghost"
                size="bare"
                style={[styles.row, { height: rowHeight }]}
                onPress={() => openDate(item.date, item.id)}
              >
                <Text header numberOfLines={1} style={styles.name}>
                  {item.clientName}
                </Text>
                <Text>{item.label}</Text>
              </Button>
            )}
          />
        </CalendarProvider>
      </CalendarPane>
    );
  }

  return (
    <View style={styles.screen}>
      <Tabs.Screen options={pageHeaderOptions("Calendar", headerLabel)} />
      <View style={styles.toolbar}>
        <View style={styles.group} accessibilityRole="tablist">
          {views.map((view) => (
            <View
              key={view}
              onLayout={({ nativeEvent }) => {
                const measured = nativeEvent.layout.width;
                if (view === "Calendar") calendarTabWidth.value = measured;
                else agendaTabWidth.value = measured;
              }}
            >
              <Button
                size="bare"
                style={styles.tab}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === view }}
                variant="ghost"
                onPress={() => {
                  const index = views.indexOf(view);
                  pager.current?.scrollTo({
                    x: (reverseOffsets ? 1 - index : index) * pageWidth,
                    animated: true,
                  });
                }}
              >
                <Animated.Text
                  style={[
                    styles.tabLabel,
                    view === "Calendar" ? calendarLabelStyle : agendaLabelStyle,
                  ]}
                >
                  {view}
                </Animated.Text>
              </Button>
            </View>
          ))}
          <Animated.View
            pointerEvents="none"
            style={[styles.underline, underlineStyle]}
          />
        </View>
        <SegmentedControl
          accessibilityLabel="Care filter"
          options={calendarCareOptions}
          value={careScope}
          onChange={(scope) => {
            const date = browsingDate.current;
            setAnchor(date);
            visibleCalendarMonth.current = monthNumber(date);
            setCalendarJumpPending(false);
            setAgendaAnchor(date);
            setAgendaJumpDate(undefined);
            setVisibleAgendaDates([]);
            setAgendaAtEnd(false);
            setCareScope(scope);
          }}
        />
      </View>
      <Animated.ScrollView
        onLayout={({ nativeEvent }) => setPageWidth(nativeEvent.layout.width)}
        onScroll={onPageScroll}
        scrollEventThrottle={16}
        ref={pager}
        horizontal
        pagingEnabled
        directionalLockEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        testID="calendar-pager"
      >
        {views.map((view) => (
          <View
            key={view}
            style={{ width: pageWidth }}
            accessibilityElementsHidden={mode !== view}
            importantForAccessibility={
              mode === view ? "auto" : "no-hide-descendants"
            }
          >
            {renderPage(view)}
          </View>
        ))}
      </Animated.ScrollView>
    </View>
  );
}
const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.background },
  pane: { flex: 1 },
  paneLoading: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.background,
  },
  day: {
    width: 32,
    height: 32,
    alignItems: "center",
  },
  dayNumber: {
    marginTop: Platform.OS === "android" ? 4 : 6,
    fontSize: 16,
  },
  todayNumber: { color: theme.secondary },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    paddingLeft: 20,
    paddingRight: 10,
    gap: 4,
    borderBottomWidth: 1,
    borderColor: theme.border,
  },
  group: { flexDirection: "row", alignItems: "center", gap: tabGap },
  tab: { paddingTop: 15, paddingBottom: 13 },
  tabLabel: {
    fontFamily: fontFamilies.base.semiBold,
    fontSize: fontSize.md,
    color: theme.mutedForeground,
  },
  underline: {
    position: "absolute",
    start: 0,
    bottom: -1,
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.primary,
  },
  section: {
    justifyContent: "center",
    paddingHorizontal: 18,
    backgroundColor: theme.muted,
  },
  row: {
    alignItems: "flex-start",
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderColor: theme.border,
    borderRadius: 0,
  },
  name: { fontSize: 20, color: theme.primary },
}));
