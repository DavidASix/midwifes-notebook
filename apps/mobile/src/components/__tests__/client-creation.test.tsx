import { createHistoryDatabase } from "@/test-utils/history-database";
import React from "react";
import { Alert } from "react-native";

import { act, fireEvent, renderWithTheme, screen, waitFor } from "@/test-utils";

import ClientsScreen from "../../../app/(app)/(tabs)/clients";
import NewClientScreen from "../../../app/(app)/clients/new";

jest.mock("react-native-keyboard-controller", () =>
  jest.requireActual("react-native-keyboard-controller/jest"),
);
jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  default: {
    createAnimatedComponent: (Component: React.ComponentType) => Component,
  },
}));

jest.mock("@gorhom/bottom-sheet", () => {
  const bottomSheetMock = jest.requireActual("@gorhom/bottom-sheet/mock");

  class MockBottomSheet extends bottomSheetMock.default {
    close() {
      this.props.onClose?.();
    }
  }

  return {
    __esModule: true,
    ...bottomSheetMock,
    default: MockBottomSheet,
  };
});

jest.mock("expo-router", () => {
  const ReactForMock = jest.requireActual<typeof import("react")>("react");
  function MockStack() {
    return null;
  }
  const navigation = {
    addListener: jest.fn(() => jest.fn()),
    dispatch: jest.fn(),
    setOptions: jest.fn(),
  };
  MockStack.Screen = jest.fn(() => null);
  return {
    __esModule: true,
    router: {
      back: jest.fn(),
      push: jest.fn(),
    },
    Stack: MockStack,
    Tabs: { Screen: () => null },
    navigation,
    useNavigation: () => navigation,
    useFocusEffect: jest.fn((callback: () => void) => {
      ReactForMock.useEffect(callback, [callback]);
    }),
  };
});

jest.mock("@react-native-community/datetimepicker", () => ({
  __esModule: true,
  default: function MockDateTimePicker() {
    return null;
  },
}));

jest.mock("@/db", () => {
  const values = jest.fn();
  const where = jest.fn();
  const from = jest.fn(() => ({ where }));
  const db = {
    insert: jest.fn(() => ({ values })),
    select: jest.fn(() => ({ from })),
  };
  return {
    __esModule: true,
    openTransactionDb: jest.fn(),
    db,
    from,
    getDb: () => db,
    values,
    where,
  };
});

jest.mock("@/lib/toast", () => ({
  showErrorToast: jest.fn(),
  showSuccessToast: jest.fn(),
}));

const mockExpoRouter = jest.requireMock("expo-router");
const mockRouter = mockExpoRouter.router as {
  back: jest.Mock;
  push: jest.Mock;
};
const mockUseFocusEffect = mockExpoRouter.useFocusEffect as jest.Mock;
const mockDatabaseModule = jest.requireMock("@/db");
const mockDb = mockDatabaseModule.db as {
  insert: jest.Mock;
  select: jest.Mock;
};
const mockFrom = mockDatabaseModule.from as jest.Mock;
const mockWhere = mockDatabaseModule.where as jest.Mock;
const mockValues = mockDatabaseModule.values as jest.Mock;
const mockShowErrorToast = jest.requireMock("@/lib/toast")
  .showErrorToast as jest.Mock;
const mockShowSuccessToast = jest.requireMock("@/lib/toast")
  .showSuccessToast as jest.Mock;

function enterRequiredNames() {
  fireEvent.changeText(screen.getByLabelText("First name"), "  Zara ");
  fireEvent.changeText(screen.getByLabelText("Last name"), " Okafor  ");
}

describe("NewClientScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockValues.mockResolvedValue(undefined);
    mockDb.insert.mockReturnValue({ values: mockValues });
    mockWhere.mockResolvedValue([]);
    mockFrom.mockReturnValue({ where: mockWhere });
    mockDb.select.mockReturnValue({ from: mockFrom });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("rolls back a failed history write and saves the retained draft on retry", async () => {
    const database = createHistoryDatabase();
    try {
      mockDatabaseModule.openTransactionDb.mockImplementation(database.open);
      database.reader.exec(
        "CREATE TRIGGER fail_history BEFORE INSERT ON pregnancies WHEN NEW.outcome IS NULL BEGIN SELECT RAISE(ABORT, 'failure'); END",
      );
      renderWithTheme(<NewClientScreen />);
      enterRequiredNames();
      fireEvent.press(screen.getByLabelText("Expand Clinical section"));
      fireEvent.changeText(screen.getByLabelText("G (gravida)"), "2");
      fireEvent.changeText(screen.getByLabelText("P (parity)"), "1");
      fireEvent.press(screen.getByText("Add client"));
      await waitFor(() => expect(mockShowErrorToast).toHaveBeenCalled());
      expect(database.reader.prepare("SELECT id FROM clients").all()).toEqual(
        [],
      );
      expect(
        database.reader.prepare("SELECT id FROM pregnancies").all(),
      ).toEqual([]);
      expect(mockRouter.back).not.toHaveBeenCalled();
      database.reader.exec("DROP TRIGGER fail_history");
      fireEvent.press(screen.getByText("Add client"));
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
      expect(
        database.reader
          .prepare(
            "SELECT first_name, outcome FROM clients JOIN pregnancies ON clients.id=pregnancies.client_id ORDER BY pregnancies.id",
          )
          .all(),
      ).toEqual([
        { first_name: "Zara", outcome: "delivery_unspecified" },
        { first_name: "Zara", outcome: null },
      ]);
    } finally {
      database.close();
    }
  });

  it("inserts a minimal client and dismisses only after persistence succeeds", async () => {
    renderWithTheme(<NewClientScreen />);
    enterRequiredNames();

    fireEvent.press(screen.getByText("Add client"));

    await waitFor(() =>
      expect(mockValues).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: "Zara",
          lastName: "Okafor",
        }),
      ),
    );
    expect(mockShowSuccessToast).toHaveBeenCalledWith(
      "Client added",
      "The client record is ready.",
    );
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
  });

  it("shows an app-wide toast and inline errors when required names are missing", () => {
    renderWithTheme(<NewClientScreen />);

    fireEvent.press(screen.getByText("Add client"));

    expect(mockShowErrorToast).toHaveBeenCalledWith(
      "Review highlighted fields",
      "Correct the highlighted fields and try again.",
    );
    expect(screen.getByText("First name is required.")).toBeTruthy();
    expect(screen.getByText("Last name is required.")).toBeTruthy();
    expect(mockValues).not.toHaveBeenCalled();
  });

  it("shows a parity error when P exceeds G", () => {
    renderWithTheme(<NewClientScreen />);
    enterRequiredNames();
    fireEvent.press(screen.getByLabelText("Expand Clinical section"));
    fireEvent.changeText(screen.getByLabelText("G (gravida)"), "2");
    fireEvent.changeText(screen.getByLabelText("P (parity)"), "3");
    fireEvent.press(screen.getByText("Add client"));

    expect(screen.getByText("P cannot exceed G.")).toBeTruthy();
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it("blocks an invalid age and allows saving after correction", async () => {
    renderWithTheme(<NewClientScreen />);
    enterRequiredNames();
    fireEvent.changeText(
      screen.getByLabelText("Age, if birth date is unknown"),
      "0",
    );

    fireEvent.press(screen.getByText("Add client"));

    expect(mockShowErrorToast).toHaveBeenCalledTimes(1);
    expect(mockValues).not.toHaveBeenCalled();
    expect(
      screen.getByLabelText("Age, if birth date is unknown").props.value,
    ).toBe("0");

    fireEvent.changeText(
      screen.getByLabelText("Age, if birth date is unknown"),
      "32",
    );
    fireEvent.press(screen.getByText("Add client"));

    await waitFor(() =>
      expect(mockValues).toHaveBeenCalledWith(
        expect.objectContaining({ age: 32 }),
      ),
    );
  });

  it("disables native dismissal and confirms dirty navigation attempts", () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation();
    renderWithTheme(<NewClientScreen />);

    const screenOptions =
      mockExpoRouter.Stack.Screen.mock.calls.at(-1)[0].options;
    expect(screenOptions.gestureEnabled).toBe(false);

    fireEvent.changeText(screen.getByLabelText("First name"), "Zara");

    const beforeRemove = mockExpoRouter.navigation.addListener.mock.calls
      .filter(([eventName]: [string]) => eventName === "beforeRemove")
      .at(-1)[1];
    const action = { type: "GO_BACK" };
    const event = { data: { action }, preventDefault: jest.fn() };
    act(() => beforeRemove(event));

    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(alertSpy).toHaveBeenCalledWith(
      "Discard this client?",
      "Your changes have not been saved.",
      expect.any(Array),
      expect.objectContaining({
        cancelable: true,
        onDismiss: expect.any(Function),
      }),
    );
    const buttons = alertSpy.mock.calls[0][2];
    act(() => buttons?.[1].onPress?.());
    expect(mockExpoRouter.navigation.dispatch).toHaveBeenCalledWith(action);
  });

  it("lets nullable clinical choices return to an unset value", async () => {
    renderWithTheme(<NewClientScreen />);
    enterRequiredNames();
    fireEvent.press(screen.getByLabelText("Expand Clinical section"));
    const oPositive = screen.getByLabelText("Blood type: O+");
    fireEvent.press(oPositive);
    fireEvent.press(oPositive);

    fireEvent.press(screen.getByText("Add client"));

    await waitFor(() => {
      expect(mockValues).toHaveBeenCalledWith(
        expect.objectContaining({ bloodType: undefined }),
      );
    });
  });

  it("keeps Identity open and reveals the combined Clinical section on demand", () => {
    renderWithTheme(<NewClientScreen />);

    expect(screen.getByLabelText("First name")).toBeTruthy();
    expect(screen.getByText("Clinical")).toBeTruthy();
    expect(screen.queryByText("Estimated delivery date")).toBeNull();
    expect(screen.queryByText("Blood type")).toBeNull();
    expect(screen.queryByText("Pregnancy & care")).toBeNull();

    fireEvent.press(screen.getByLabelText("Expand Clinical section"));

    expect(screen.queryByText("Estimated delivery date")).toBeNull();
    expect(screen.queryByLabelText("Gravida")).toBeNull();
    expect(screen.queryByLabelText("Parity")).toBeNull();
    expect(screen.getByText("Blood type")).toBeTruthy();
    expect(screen.getByLabelText("Collapse Clinical section")).toBeTruthy();
  });

  it("keeps Partner details collapsed until requested", () => {
    renderWithTheme(<NewClientScreen />);

    expect(screen.queryByLabelText("Partner phone number")).toBeNull();
    fireEvent.press(screen.getByLabelText("Expand Partner section"));
    expect(screen.getByLabelText("Partner phone number")).toBeTruthy();
  });

  it("retains entered data and stays open when the database rejects the insert", async () => {
    mockValues.mockRejectedValueOnce(new Error("database unavailable"));
    renderWithTheme(<NewClientScreen />);
    enterRequiredNames();

    fireEvent.press(screen.getByText("Add client"));

    await waitFor(() =>
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        "Couldn't add client",
        "Your entries are still here. Please try again.",
      ),
    );
    expect(screen.getByLabelText("First name").props.value).toBe("  Zara ");
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("prevents a second insert while submission is pending", async () => {
    let resolveInsert: (() => void) | undefined;
    mockValues.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveInsert = resolve;
        }),
    );
    renderWithTheme(<NewClientScreen />);
    enterRequiredNames();
    const addButton = screen.getByText("Add client");

    fireEvent.press(addButton);
    fireEvent.press(addButton);

    expect(mockValues).toHaveBeenCalledTimes(1);
    await act(async () => resolveInsert?.());
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
  });
});

describe("ClientsScreen focus refresh", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWhere.mockResolvedValue([]);
    mockFrom.mockReturnValue({ where: mockWhere });
    mockDb.select.mockReturnValue({ from: mockFrom });
  });

  it("queries clients again whenever the list regains focus", async () => {
    renderWithTheme(<ClientsScreen />);
    await waitFor(() => expect(mockFrom).toHaveBeenCalledTimes(2));

    const latestFocusCallback = mockUseFocusEffect.mock.calls.at(-1)?.[0];
    act(() => latestFocusCallback?.());

    await waitFor(() => expect(mockFrom).toHaveBeenCalledTimes(4));
  });

  it("recovers when retrying after a database row fails validation", async () => {
    mockWhere.mockResolvedValueOnce([{ id: 1 }]).mockResolvedValueOnce([]);
    renderWithTheme(<ClientsScreen />);

    expect(await screen.findByText("Couldn’t load clients")).toBeTruthy();
    fireEvent.press(screen.getByText("Retry"));

    expect(await screen.findByText("No clients yet.")).toBeTruthy();
    expect(mockFrom).toHaveBeenCalledTimes(4);
  });
});
