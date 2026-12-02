import { createContext } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import StatisticsScreen from "../../app/(app)/(tabs)/statistics";
import { fetchStatistics, type Statistics } from "@/lib/statistics";

const mockTabFocus = createContext(true);
jest.mock("expo-router", () => ({
  Tabs: { Screen: () => null },
  useFocusEffect(effect: () => void | (() => void)) {
    const { useContext, useEffect } =
      jest.requireActual<typeof import("react")>("react");
    const focused = useContext(mockTabFocus);
    useEffect(() => {
      if (focused) return effect();
    }, [focused, effect]);
  },
}));

jest.mock("@/db", () => ({ getDb: jest.fn() }));
jest.mock("@/lib/statistics", () => ({
  ...jest.requireActual("@/lib/statistics"),
  fetchStatistics: jest.fn(),
}));
jest.mock("react-native-chart-kit/v2", () => ({ DonutChart: () => null }));
jest.mock("@/components/ui/SegmentedControl", () => ({
  SegmentedControl: () => null,
}));

const stats: Statistics = {
  total: 11,
  added: 0,
  prenatal: 0,
  postpartum: 0,
  due: 0,
  nextDue: null,
  deliveries: 0,
  methods: { SVD: 0, AVD: 0, "C-Section": 0 },
  sexes: { female: 0, male: 0 },
  pairedDates: 0,
  onDueDate: 0,
  average: null,
  median: null,
  weightCount: 0,
};

/** Keeps the tab mounted across focus changes, as the tab navigator does. */
function dashboard(focused: boolean) {
  return (
    <mockTabFocus.Provider value={focused}>
      <StatisticsScreen />
    </mockTabFocus.Provider>
  );
}

beforeEach(() => {
  jest.mocked(fetchStatistics).mockReset();
});

it("refreshes the client total when returning to Statistics", async () => {
  jest.mocked(fetchStatistics).mockResolvedValueOnce(stats);
  const { rerender } = render(dashboard(true));
  expect(await screen.findByText("11")).toBeVisible();

  rerender(dashboard(false));
  jest.mocked(fetchStatistics).mockResolvedValueOnce({ ...stats, total: 12 });
  rerender(dashboard(true));
  expect(await screen.findByText("12")).toBeVisible();
});

it("recovers the client total when Retry succeeds", async () => {
  jest
    .mocked(fetchStatistics)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(stats);
  render(dashboard(true));
  fireEvent.press(await screen.findByRole("button", { name: "Retry" }));
  expect(await screen.findByText("11")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
});
