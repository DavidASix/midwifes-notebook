import React from "react";
import {
  Dimensions,
  I18nManager,
  Platform,
  ScrollView,
  type LayoutChangeEvent,
  type ViewToken,
} from "react-native";
import type { CalendarListProps } from "react-native-calendars";
import { router } from "expo-router";
import CalendarScreen from "../../app/(app)/(tabs)/calendar";
import CalendarEventSheet from "../../app/(app)/calendar-events";
import { fetchCalendarEvents, type CalendarEvent } from "@/lib/calendar-events";
import { toIsoDate } from "@/lib/dates";
import {
  act,
  fireEvent,
  renderWithTheme,
  screen,
  userEvent,
  waitFor,
} from "@/test-utils";

jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  default: jest.requireActual("react-native").Animated,
  interpolateColor: (progress: number, _: number[], colors: string[]) =>
    colors[Math.round(progress)],
  useAnimatedScrollHandler:
    (handle: (event: object) => void) => (event: { nativeEvent: object }) =>
      handle(event.nativeEvent),
  useSharedValue: (value: number) =>
    jest.requireActual("react").useRef({ value }).current,
  useAnimatedStyle: (style: () => object) => style(),
  withTiming: (target: number) => target,
}));

jest.mock("react-native-worklets", () => ({
  scheduleOnRN: (fn: (value: string) => void, value: string) => fn(value),
}));

jest.mock("@/lib/calendar-events", () => ({
  fetchCalendarEvents: jest.fn(),
  calendarMarkerColors: { birthday: "mutedForeground", estimate: "secondary" },
}));
jest.mock("@gorhom/bottom-sheet", () => ({
  __esModule: true,
  ...jest.requireActual("@gorhom/bottom-sheet/mock"),
}));
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  Stack: { Screen: () => null },
  Tabs: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (callback: () => void | (() => void)) =>
    jest.requireActual("react").useEffect(callback, [callback]),
  useNavigation: () => ({ addListener: () => () => {} }),
}));
let mockHoldMonthLayout = false;
const mockMonthList = jest.fn<void, [CalendarListProps]>();
let mockAgendaDateChanged: ((date: string) => void) | undefined;
let mockAgendaViewabilityChanged:
  | ((info: { viewableItems: ViewToken[] }) => void)
  | undefined;
jest.mock("react-native-calendars", () => {
  const React = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  const { Calendar } = jest.requireActual("react-native-calendars");
  return {
    CalendarList: (props: CalendarListProps) => {
      mockMonthList(props);
      const { onHeaderLayout } = props;
      React.useLayoutEffect(() => {
        if (!mockHoldMonthLayout)
          onHeaderLayout?.({
            nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 72 } },
          } as LayoutChangeEvent);
      }, [onHeaderLayout]);
      return (
        <View testID="month-grid" onLayout={onHeaderLayout}>
          <Calendar {...props} current="2026-08-01" />
        </View>
      );
    },
    CalendarProvider: ({
      children,
      onDateChanged,
    }: React.PropsWithChildren<{ onDateChanged: (date: string) => void }>) => {
      mockAgendaDateChanged = onDateChanged;
      return children;
    },
    AgendaList: ({
      sections,
      renderItem,
      onViewableItemsChanged,
    }: {
      sections: { data: CalendarEvent[] }[];
      renderItem: (props: { item: CalendarEvent }) => React.ReactElement;
      onViewableItemsChanged: (info: { viewableItems: ViewToken[] }) => void;
    }) => {
      mockAgendaViewabilityChanged = onViewableItemsChanged;
      React.useLayoutEffect(() => {
        const item = sections[0]?.data[0];
        if (item)
          onViewableItemsChanged({
            viewableItems: [{ item, key: item.id, index: 0, isViewable: true }],
          });
      }, [sections, onViewableItemsChanged]);
      return sections.flatMap((section) =>
        section.data.map((item) => (
          <React.Fragment key={item.id}>{renderItem({ item })}</React.Fragment>
        )),
      );
    },
  };
});
const date = "2026-08-15";
const events: CalendarEvent[] = [
  {
    id: "birthday-1-2026",
    date,
    clientName: "Ada Kent",
    clientId: 1,
    label: "Client birthday",
    kind: "birthday",
  },
  {
    id: "pregnancy-2",
    date,
    clientName: "Ada Kent",
    clientId: 1,
    pregnancyId: 2,
    label: "Estimated due date",
    kind: "estimate",
  },
];
beforeEach(() => {
  jest.clearAllMocks();
  mockHoldMonthLayout = false;
  mockAgendaDateChanged = undefined;
  mockAgendaViewabilityChanged = undefined;
  jest.mocked(fetchCalendarEvents).mockResolvedValue(events);
  mockParams = { date, careScope: "in-care" };
});

it("covers Agenda during the swipe until the destination date becomes visible", async () => {
  const now = new Date();
  const destinationMonth = new Date(now.getFullYear(), now.getMonth() + 5, 1);
  const firstEvent = { ...events[0], date: toIsoDate(now) };
  const destinationEvent = {
    ...events[1],
    date: toIsoDate(
      new Date(destinationMonth.getFullYear(), destinationMonth.getMonth(), 2),
    ),
  };
  jest
    .mocked(fetchCalendarEvents)
    .mockResolvedValue([firstEvent, destinationEvent]);
  renderWithTheme(<CalendarScreen />);
  await screen.findByText(firstEvent.label, { includeHiddenElements: true });
  expect(
    screen.queryByText("Loading agenda…", { includeHiddenElements: true }),
  ).toBeNull();
  act(() =>
    mockAgendaViewabilityChanged?.({
      viewableItems: [firstEvent, destinationEvent].map((item, index) => ({
        item,
        key: item.id,
        index,
        isViewable: true,
      })),
    }),
  );

  act(() =>
    mockMonthList.mock.lastCall?.[0].onVisibleMonthsChange?.([
      {
        dateString: toIsoDate(destinationMonth),
        year: destinationMonth.getFullYear(),
        month: destinationMonth.getMonth() + 1,
        day: 1,
        timestamp: destinationMonth.getTime(),
      },
    ]),
  );
  const pager = screen.getByTestId("calendar-pager");
  const width = Dimensions.get("window").width;
  fireEvent.scroll(pager, {
    nativeEvent: { contentOffset: { x: width / 2, y: 0 } },
  });
  expect(
    screen.getByText("Loading agenda…", { includeHiddenElements: true }),
  ).toBeTruthy();
  fireEvent.scroll(pager, {
    nativeEvent: { contentOffset: { x: width, y: 0 } },
  });
  expect(screen.getByText("Loading agenda…")).toBeTruthy();
  expect(screen.queryByText(firstEvent.label)).toBeNull();

  act(() =>
    mockAgendaViewabilityChanged?.({
      viewableItems: [
        {
          item: destinationEvent,
          key: destinationEvent.id,
          index: 0,
          isViewable: true,
        },
      ],
    }),
  );
  expect(screen.queryByText("Loading agenda…")).toBeNull();
  expect(screen.getByText(destinationEvent.label)).toBeTruthy();
});

it("covers Calendar before returning from Agenda and until the destination grid lays out", async () => {
  renderWithTheme(<CalendarScreen />);
  await screen.findByRole("button", { name: /2 events/ });
  const pager = screen.getByTestId("calendar-pager");
  fireEvent.scroll(pager, {
    nativeEvent: { contentOffset: { x: Dimensions.get("window").width, y: 0 } },
  });
  const now = new Date();
  const destination = toIsoDate(
    new Date(now.getFullYear(), now.getMonth() + 5, 2),
  );
  expect(
    screen.queryByText("Loading calendar…", { includeHiddenElements: true }),
  ).toBeNull();
  act(() => mockAgendaDateChanged?.(destination));
  mockHoldMonthLayout = true;
  fireEvent.scroll(pager, {
    nativeEvent: {
      contentOffset: { x: Dimensions.get("window").width / 2, y: 0 },
    },
  });
  expect(
    screen.getByText("Loading calendar…", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(
    screen.getByRole("tab", { name: "Agenda", selected: true }),
  ).toBeTruthy();
  fireEvent.scroll(pager, { nativeEvent: { contentOffset: { x: 0, y: 0 } } });

  expect(mockMonthList).toHaveBeenLastCalledWith(
    expect.objectContaining({ current: destination }),
  );
  expect(screen.getByText("Loading calendar…")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /2 events/ })).toBeNull();

  fireEvent(
    screen.getByTestId("month-grid", { includeHiddenElements: true }),
    "layout",
  );
  expect(screen.queryByText("Loading calendar…")).toBeNull();
  expect(screen.getByRole("button", { name: /2 events/ })).toBeTruthy();
});

it("reloads events at month rollover and restores the visible month", async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 7, 31, 23, 59, 59));
  const calendar = renderWithTheme(<CalendarScreen />);
  try {
    await screen.findByRole("button", { name: /2 events/ });
    act(() => {
      mockMonthList.mock.lastCall?.[0].onVisibleMonthsChange?.([
        {
          dateString: "2026-11-01",
          year: 2026,
          month: 11,
          day: 1,
          timestamp: 0,
        },
      ]);
    });
    let resolveEvents: (result: CalendarEvent[]) => void = () => {};
    jest.mocked(fetchCalendarEvents).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveEvents = resolve;
        }),
    );

    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText("Loading calendar…")).toBeTruthy();
    expect(fetchCalendarEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ startDate: "2022-07-01" }),
    );

    await act(async () => resolveEvents(events));
    expect(mockMonthList).toHaveBeenLastCalledWith(
      expect.objectContaining({ current: "2026-11-01" }),
    );
    expect(screen.queryByText("Loading calendar…")).toBeNull();
  } finally {
    calendar.unmount();
    jest.useRealTimers();
  }
});
it("opens a whole marked day or an individual agenda event with the current care filter", async () => {
  renderWithTheme(<CalendarScreen />);
  const emptyDay = await screen.findByRole("text", { name: /14 August 2026/ });
  expect(screen.queryByRole("button", { name: /14 August 2026/ })).toBeNull();
  await userEvent.press(emptyDay);
  expect(router.push).not.toHaveBeenCalled();
  fireEvent.press(await screen.findByRole("button", { name: /2 events/ }));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/calendar-events",
    params: { date, careScope: "in-care" },
  });
  expect(
    screen.getByRole("radio", { name: "In care", checked: true }),
  ).toBeTruthy();
  fireEvent.press(screen.getByRole("radio", { name: "All clients" }));
  expect(
    screen.getByRole("radio", { name: "All clients", checked: true }),
  ).toBeTruthy();
  await waitFor(() =>
    expect(fetchCalendarEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ careScope: "all" }),
    ),
  );
  fireEvent.press(screen.getByText("Agenda"));
  fireEvent.scroll(screen.getByTestId("calendar-pager"), {
    nativeEvent: { contentOffset: { x: Dimensions.get("window").width, y: 0 } },
  });
  fireEvent.press(await screen.findByText("Estimated due date"));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/calendar-events",
    params: { date, careScope: "all", eventId: "pregnancy-2" },
  });
});
it("synchronizes the selected tab with a completed horizontal swipe", async () => {
  renderWithTheme(<CalendarScreen />);
  await screen.findByRole("button", { name: /2 events/ });
  const pager = screen.getByTestId("calendar-pager");
  const width = Dimensions.get("window").width;
  fireEvent.scroll(pager, {
    nativeEvent: { contentOffset: { x: width * 0.8 } },
  });
  expect(
    screen.getByRole("tab", { name: "Calendar", selected: true }),
  ).toBeTruthy();
  fireEvent.scroll(pager, {
    nativeEvent: { contentOffset: { x: width } },
  });
  expect(
    screen.getByRole("tab", { name: "Agenda", selected: true }),
  ).toBeTruthy();
  fireEvent.scroll(pager, {
    nativeEvent: { contentOffset: { x: 0 } },
  });
  expect(
    screen.getByRole("tab", { name: "Calendar", selected: true }),
  ).toBeTruthy();
});

it("maps Android RTL tab presses and swipes to the physical page offsets", async () => {
  const platform = jest.replaceProperty(Platform, "OS", "android");
  const direction = jest.replaceProperty(I18nManager, "isRTL", true);
  try {
    renderWithTheme(<CalendarScreen />);
    await screen.findByRole("button", { name: /2 events/ });
    const pager = screen.getByTestId("calendar-pager");
    const scroll = jest.spyOn(
      screen.UNSAFE_getByType(ScrollView).instance,
      "scrollTo",
    );
    const width = Dimensions.get("window").width;
    fireEvent.press(screen.getByRole("tab", { name: "Agenda" }));
    expect(scroll).toHaveBeenLastCalledWith({ x: 0, animated: true });
    fireEvent.scroll(pager, { nativeEvent: { contentOffset: { x: 0 } } });
    expect(
      screen.getByRole("tab", { name: "Agenda", selected: true }),
    ).toBeTruthy();
    fireEvent.press(screen.getByRole("tab", { name: "Calendar" }));
    expect(scroll).toHaveBeenLastCalledWith({ x: width, animated: true });
    fireEvent.scroll(pager, { nativeEvent: { contentOffset: { x: width } } });
    expect(
      screen.getByRole("tab", { name: "Calendar", selected: true }),
    ).toBeTruthy();
  } finally {
    platform.restore();
    direction.restore();
  }
});

it("links the result to its client and the exact pregnancy card", async () => {
  renderWithTheme(<CalendarEventSheet />);
  fireEvent.press(await screen.findByText("View pregnancy"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/clients/[id]",
    params: { id: 1, tab: "pregnancies", pregnancyId: 2 },
  });
  fireEvent.press(screen.getAllByText("View client")[0]);
  expect(router.push).toHaveBeenLastCalledWith("/clients/1");
});
it("shows only the selected birthday and handles its removal", async () => {
  mockParams.eventId = events[0].id;
  const sheet = renderWithTheme(<CalendarEventSheet />);
  expect(await screen.findByText("Client birthday")).toBeTruthy();
  expect(screen.queryByText("View pregnancy")).toBeNull();
  sheet.unmount();
  jest.mocked(fetchCalendarEvents).mockResolvedValue([]);
  renderWithTheme(<CalendarEventSheet />);
  expect(
    await screen.findByText("No events to show for this date."),
  ).toBeTruthy();
});
