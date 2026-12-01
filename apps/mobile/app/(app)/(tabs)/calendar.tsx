import { pageHeaderOptions } from "@/components/ui/PageHeader";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Platform,
  ScrollView,
  I18nManager,
  View,
  useWindowDimensions,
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

/** Wix fixes its month range around the first current date supplied to a mounted list. */
function MonthList({
  today,
  current,
  ...props
}: CalendarListProps & { today: string; current: string }) {
  const [initialMonth] = useState(() => monthNumber(current));
  const offset = initialMonth - monthNumber(today);
  return (
    <CalendarList
      {...props}
      current={current}
      pastScrollRange={monthRange + offset}
      futureScrollRange={monthRange - offset}
    />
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

  // Pager refs
  const activeMode = useRef<CalendarView>("Calendar");
  const browsingDate = useRef(today);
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
  const window = useMemo(() => {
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
  const { events, failed, retry } = useCalendarEvents({ ...window, careScope });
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
  const layouts = useMemo(() => {
    let offset = 0;
    return sections.flatMap(({ data }) =>
      [headerHeight, ...data.map(() => rowHeight), 0].map((length) => {
        const layout = { length, offset };
        offset += length;
        return layout;
      }),
    );
  }, [sections, headerHeight, rowHeight]);
  const agendaDate =
    sections.find((section) => section.title >= anchor)?.title ??
    sections.at(-1)?.title ??
    anchor;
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
  const selectView = useCallback((view: CalendarView) => {
    if (activeMode.current === view) return;
    setAnchor(browsingDate.current);
    activeMode.current = view;
    setMode(view);
  }, []);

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

  /** Opens the whole day from Calendar or the specified event from Agenda. */
  function openDate(date: string, eventId?: string) {
    browsingDate.current = date;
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
          key={theme.background}
          current={anchor}
          dayComponent={CalendarDay}
          markingType="multi-dot"
          markedDates={markedDates}
          theme={calendarTheme}
          onVisibleMonthsChange={(months) => {
            if (activeMode.current !== "Calendar") return;
            const visible = months[0]?.dateString;
            if (
              visible &&
              visible.slice(0, 7) !== browsingDate.current.slice(0, 7)
            )
              browsingDate.current = visible.slice(0, 7) + "-01";
          }}
          onDayPress={({ dateString }) => {
            if (markedDates[dateString]) openDate(dateString);
          }}
        />
      );
    if (sections.length === 0)
      return <StateView message="No calendar events for these clients." />;
    return (
      <CalendarProvider
        date={agendaDate}
        onDateChanged={(date) => {
          if (activeMode.current === "Agenda") browsingDate.current = date;
        }}
      >
        <AgendaList
          sections={sections}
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
            setAnchor(browsingDate.current);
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
