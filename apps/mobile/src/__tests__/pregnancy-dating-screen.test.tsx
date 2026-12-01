import DateTimePicker from "@react-native-community/datetimepicker";
import { AppState, type AppStateStatus } from "react-native";
import ToolsScreen from "../../app/(app)/(tabs)/tools";
import { act, fireEvent, renderWithTheme, screen } from "@/test-utils";

jest.mock("expo-router", () => ({ Tabs: { Screen: () => null } }));

jest.mock("@react-native-community/datetimepicker", () => () => null);

it("accepts the initially displayed LMP on iOS when Done is pressed", () => {
  renderWithTheme(<ToolsScreen />);
  fireEvent.press(
    screen.getByRole("radio", { name: "What do you know?: Last period" }),
  );
  fireEvent.press(screen.getByLabelText("Last menstrual period: Choose date"));
  fireEvent.press(screen.getByText("Done"));
  expect(screen.getByText("0 weeks, 0 days")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("Clear Last menstrual period"));
  expect(screen.getAllByText("—")).toHaveLength(3);
  expect(screen.getByText("Gestational age today")).toBeTruthy();
  expect(screen.queryByText("0 weeks, 0 days")).toBeNull();
});

describe("current local date", () => {
  beforeEach(() =>
    jest.useFakeTimers().setSystemTime(new Date(2026, 10, 29, 23, 59, 59)),
  );
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it("withdraws derived dates for invalid age, restores them on correction, and clears the age input on reset", () => {
    renderWithTheme(<ToolsScreen />);
    fireEvent.press(
      screen.getByRole("radio", { name: "What do you know?: Gestational age" }),
    );
    const days = screen.getByLabelText("Days");
    fireEvent.changeText(days, "3");
    expect(
      screen.getByText(
        new Date(2026, 10, 26).toLocaleDateString(undefined, {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      ),
    ).toBeTruthy();

    fireEvent.changeText(days, "8");
    expect(days).toHaveDisplayValue("8");
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.getByText("Estimated due date")).toBeTruthy();

    fireEvent.changeText(days, "0");
    expect(
      screen.getByText(
        new Date(2026, 10, 29).toLocaleDateString(undefined, {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      ),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("Reset"));
    expect(days).toHaveDisplayValue("");
    expect(screen.getAllByText("—")).toHaveLength(3);
  });

  it("changes tomorrow's LMP countdown to zero gestational age at local midnight", () => {
    renderWithTheme(<ToolsScreen />);
    fireEvent.press(
      screen.getByRole("radio", { name: "What do you know?: Last period" }),
    );
    fireEvent.press(
      screen.getByLabelText("Last menstrual period: Choose date"),
    );
    fireEvent(
      screen.UNSAFE_getByType(DateTimePicker),
      "change",
      { type: "set" },
      new Date(2026, 10, 30, 12),
    );
    fireEvent.press(screen.getByText("Done"));
    expect(screen.getByText("LMP in 1 day")).toBeTruthy();
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText("0 weeks, 0 days")).toBeTruthy();
  });

  it("refreshes a suspended calculation when the app becomes active", () => {
    let changeState: ((state: AppStateStatus) => void) | undefined;
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((event, listener) => {
        if (event === "change") changeState = listener;
        return { remove: jest.fn() };
      });
    renderWithTheme(<ToolsScreen />);
    fireEvent.press(
      screen.getByRole("radio", { name: "What do you know?: Last period" }),
    );
    fireEvent.press(
      screen.getByLabelText("Last menstrual period: Choose date"),
    );
    fireEvent.press(screen.getByText("Done"));
    jest.setSystemTime(new Date(2026, 11, 2, 9));
    act(() => changeState?.("active"));
    expect(screen.getByText("0 weeks, 3 days")).toBeTruthy();
  });
});

it("carries a derived date into the newly selected input", () => {
  renderWithTheme(<ToolsScreen />);
  expect(screen.getAllByText("—")).toHaveLength(3);
  fireEvent.press(screen.getByLabelText("Estimated due date: Choose date"));
  fireEvent.press(screen.getByText("Done"));
  expect(screen.getByText("40 weeks, 0 days")).toBeTruthy();
  fireEvent.press(
    screen.getByRole("radio", { name: "What do you know?: Last period" }),
  );
  expect(screen.getByLabelText("Clear Last menstrual period")).toBeTruthy();
  expect(screen.queryByLabelText("Clear Estimated due date")).toBeNull();
  expect(screen.getByText("40 weeks, 0 days")).toBeTruthy();
  fireEvent.press(
    screen.getByRole("radio", { name: "What do you know?: Gestational age" }),
  );
  expect(screen.getByLabelText("Weeks")).toHaveDisplayValue("40");
  expect(screen.queryByText("Gestational age today")).toBeNull();
});
