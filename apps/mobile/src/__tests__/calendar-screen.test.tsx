import React from "react";
import { router } from "expo-router";
import CalendarEventSheet from "../../app/(app)/calendar-events";
import { fetchCalendarEvents, type CalendarEvent } from "@/lib/calendar-events";
import { fireEvent, renderWithTheme, screen } from "@/test-utils";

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
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (callback: () => void | (() => void)) =>
    jest.requireActual("react").useEffect(callback, [callback]),
  useNavigation: () => ({ addListener: () => () => {} }),
}));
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
  jest.mocked(fetchCalendarEvents).mockResolvedValue(events);
  mockParams = { date, careScope: "in-care" };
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
