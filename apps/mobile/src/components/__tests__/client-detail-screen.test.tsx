import React from "react";
import { Alert } from "react-native";

import ClientDetailScreen from "../../../app/(app)/clients/[id]";
import { pregnanciesSchema } from "@/db/schema";
import { createPregnancySeedData } from "../../../scripts/seed/pregnancies";
import type { ClientRecord } from "@/lib/client-detail";
import { act, fireEvent, renderWithTheme, screen, waitFor } from "@/test-utils";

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

let mockRouteId: string | string[] | undefined = "1";
jest.mock("expo-router", () => {
  const ReactForMock = jest.requireActual<typeof import("react")>("react");
  function MockStack() {
    return null;
  }
  const navigation = {
    addListener: jest.fn(() => jest.fn()),
    dispatch: jest.fn(),
  };
  MockStack.Screen = jest.fn(() => null);
  return {
    __esModule: true,
    Stack: MockStack,
    router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
    useFocusEffect: jest.fn((callback: () => void | (() => void)) => {
      ReactForMock.useEffect(callback, [callback]);
    }),
    useLocalSearchParams: () => ({ id: mockRouteId }),
    useNavigation: () => navigation,
  };
});

jest.mock("@/db", () => {
  const limit = jest.fn();
  const where = jest.fn(() => ({ limit }));
  const pregnancyWhere = jest.fn().mockResolvedValue([]);
  const from = jest.fn(() => ({ where }));
  const returning = jest.fn();
  const updateWhere = jest.fn(() => ({ returning }));
  const set = jest.fn(() => ({ where: updateWhere }));
  const db = {
    select: jest.fn(() => ({ from })),
    update: jest.fn(() => ({ set })),
  };
  return {
    __esModule: true,
    db,
    from,
    pregnancyWhere,
    getDb: () => db,
    limit,
    returning,
    set,
    updateWhere,
    where,
  };
});

jest.mock("@/lib/toast", () => ({
  showErrorToast: jest.fn(),
  showSuccessToast: jest.fn(),
}));

const mockExpoRouter = jest.requireMock("expo-router");
const mockUseFocusEffect = mockExpoRouter.useFocusEffect as jest.Mock;
const mockRouter = mockExpoRouter.router as {
  back: jest.Mock;
  replace: jest.Mock;
};
const mockDatabaseModule = jest.requireMock("@/db");
const mockDb = mockDatabaseModule.db as { select: jest.Mock };
const mockFrom = mockDatabaseModule.from as jest.Mock;
const mockLimit = mockDatabaseModule.limit as jest.Mock;
const mockWhere = mockDatabaseModule.where as jest.Mock;
const mockReturning = mockDatabaseModule.returning as jest.Mock;
const mockSet = mockDatabaseModule.set as jest.Mock;
const mockShowSuccessToast = jest.requireMock("@/lib/toast")
  .showSuccessToast as jest.Mock;
const mockShowErrorToast = jest.requireMock("@/lib/toast")
  .showErrorToast as jest.Mock;

function makeClient(overrides: Partial<ClientRecord> = {}): ClientRecord {
  return {
    id: 1,
    firstName: "Eleanor",
    lastName: "Rigby",
    middleName: null,
    preferredName: null,
    address: null,
    primaryPhone: null,
    dateOfBirth: null,
    age: null,
    estimatedDeliveryDate: null,
    actualDeliveryDate: null,
    gravida: 0,
    parity: 0,
    bloodType: null,
    rhStatus: null,
    gbsStatus: null,
    deliveryMethod: null,
    tearDegree: null,
    riskFactors: null,
    partnerName: null,
    partnerRelationship: null,
    partnerPhone: null,
    partnerBloodType: null,
    isActive: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("ClientDetailScreen data lifecycle", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteId = "1";
    mockLimit.mockResolvedValue([makeClient()]);
    mockWhere.mockReturnValue({ limit: mockLimit });
    mockDatabaseModule.pregnancyWhere.mockResolvedValue([]);
    mockFrom.mockImplementation((table) => ({
      where:
        table === jest.requireActual("@/db/schema").pregnancies
          ? mockDatabaseModule.pregnancyWhere
          : mockWhere,
    }));
    mockDb.select.mockReturnValue({ from: mockFrom });
    mockReturning.mockImplementation(async () => [
      { ...makeClient(), ...mockSet.mock.calls.at(-1)?.[0] },
    ]);
  });

  it("loads delivery summaries from pregnancies and preserves them after a care-status change", async () => {
    const records = createPregnancySeedData([10, 11, 12, 1])
      .filter((row) => row.clientId === 1)
      .map((row, index) => pregnanciesSchema.parse({ ...row, id: index + 1 }));
    mockDatabaseModule.pregnancyWhere.mockResolvedValue(records);
    mockLimit.mockResolvedValueOnce([makeClient({ isActive: 0 })]);
    renderWithTheme(<ClientDetailScreen />);
    await screen.findByText("Eleanor Rigby");
    fireEvent(screen.getByTestId("client-detail-pager"), "layout", {
      nativeEvent: { layout: { width: 320, height: 600, x: 0, y: 0 } },
    });
    expect(screen.getByText("G3 P2")).toBeTruthy();
    expect(screen.getByText("2026-06-02")).toBeTruthy();
    fireEvent(screen.getByLabelText("Client is in care"), "valueChange", true);
    expect(await screen.findByText("Postpartum")).toBeTruthy();
    expect(screen.getByText("G3 P2")).toBeTruthy();
  });

  it("shows a recoverable error for malformed pregnancy rows instead of a partial client summary", async () => {
    mockDatabaseModule.pregnancyWhere.mockResolvedValue([{ id: 1 }]);
    renderWithTheme(<ClientDetailScreen />);
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(screen.queryByText("Eleanor Rigby")).toBeNull();

    mockDatabaseModule.pregnancyWhere.mockResolvedValueOnce([]);
    fireEvent.press(retry);

    expect(await screen.findByText("Eleanor Rigby")).toBeTruthy();
    expect(mockDatabaseModule.pregnancyWhere).toHaveBeenCalledTimes(2);
  });

  it("rejects coercible record IDs without querying or stranding the user", async () => {
    mockRouteId = "4e1";
    renderWithTheme(<ClientDetailScreen />);

    expect(await screen.findByText("Invalid client")).toBeTruthy();
    expect(mockDb.select).not.toHaveBeenCalled();

    fireEvent.press(screen.getByText("Back to clients"));
    expect(mockRouter.replace).toHaveBeenCalledWith("/(app)/(tabs)/clients");
  });

  it("shows a missing state when no non-deleted client matches", async () => {
    mockLimit.mockResolvedValueOnce([]);
    renderWithTheme(<ClientDetailScreen />);

    expect(await screen.findByText("Client not found")).toBeTruthy();
    expect(mockWhere).toHaveBeenCalledTimes(1);
    expect(mockLimit).toHaveBeenCalledWith(1);

    fireEvent.press(screen.getByText("Back to clients"));
    expect(mockRouter.replace).toHaveBeenCalledWith("/(app)/(tabs)/clients");
  });

  it("keeps the sheet open after a query failure and retries in place", async () => {
    mockLimit
      .mockRejectedValueOnce(new Error("database unavailable"))
      .mockResolvedValueOnce([makeClient()]);
    renderWithTheme(<ClientDetailScreen />);

    expect(await screen.findByText("Couldn’t load client")).toBeTruthy();
    fireEvent.press(screen.getByText("Retry"));

    expect(await screen.findByText("Eleanor Rigby")).toBeTruthy();
    expect(mockLimit).toHaveBeenCalledTimes(2);
  });

  it("shows a recoverable error when a database row fails runtime validation", async () => {
    mockLimit.mockResolvedValueOnce([
      makeClient({ dateOfBirth: "2026-02-31" }),
    ]);
    renderWithTheme(<ClientDetailScreen />);

    expect(await screen.findByText("Couldn’t load client")).toBeTruthy();
    expect(screen.getByText("Retry")).toBeTruthy();
    expect(screen.queryByText("Eleanor Rigby")).toBeNull();
  });

  it("reloads fresh client data whenever the detail route regains focus", async () => {
    mockLimit
      .mockResolvedValueOnce([makeClient()])
      .mockResolvedValueOnce([makeClient({ preferredName: "Ellie" })]);
    renderWithTheme(<ClientDetailScreen />);
    expect(await screen.findByText("Eleanor Rigby")).toBeTruthy();
    fireEvent(screen.getByTestId("client-detail-pager"), "layout", {
      nativeEvent: {
        layout: { width: 320, height: 600, x: 0, y: 0 },
      },
    });
    fireEvent.press(screen.getByRole("tab", { name: "Notes" }));
    expect(
      screen.getByRole("tab", { name: "Notes" }).props.accessibilityState
        .selected,
    ).toBe(true);

    const clientFocusCallback = mockUseFocusEffect.mock.calls[0]?.[0];
    await act(async () => {
      await clientFocusCallback?.();
    });

    await waitFor(() => expect(mockLimit).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Ellie")).toBeTruthy();
    expect(
      screen.getByRole("tab", { name: "Notes" }).props.accessibilityState
        .selected,
    ).toBe(true);
  });

  it("confirms moving out of care and updates the displayed derived status", async () => {
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation();
    renderWithTheme(<ClientDetailScreen />);
    expect(await screen.findByText("Eleanor Rigby")).toBeTruthy();
    fireEvent(screen.getByTestId("client-detail-pager"), "layout", {
      nativeEvent: { layout: { width: 320, height: 600, x: 0, y: 0 } },
    });

    fireEvent(screen.getByLabelText("Client is in care"), "valueChange", false);
    expect(mockSet).not.toHaveBeenCalled();
    const buttons = alertSpy.mock.calls.at(-1)?.[2];
    await act(async () => buttons?.[1].onPress?.());

    await waitFor(() =>
      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: 0, updatedAt: expect.any(String) }),
      ),
    );
    expect(await screen.findByText("Out of Care")).toBeTruthy();
    expect(mockShowSuccessToast).toHaveBeenCalledWith(
      "Client moved out of care",
    );
  });

  it("returns a client to care immediately without confirmation", async () => {
    mockLimit.mockResolvedValueOnce([makeClient({ isActive: 0 })]);
    const alertSpy = jest.spyOn(Alert, "alert").mockImplementation();
    renderWithTheme(<ClientDetailScreen />);
    expect(await screen.findByText("Eleanor Rigby")).toBeTruthy();
    fireEvent(screen.getByTestId("client-detail-pager"), "layout", {
      nativeEvent: { layout: { width: 320, height: 600, x: 0, y: 0 } },
    });

    fireEvent(screen.getByLabelText("Client is in care"), "valueChange", true);

    await waitFor(() =>
      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: 1 }),
      ),
    );
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("keeps the stored care status when persistence fails", async () => {
    mockLimit.mockResolvedValueOnce([makeClient({ isActive: 0 })]);
    mockReturning.mockRejectedValueOnce(new Error("database unavailable"));
    renderWithTheme(<ClientDetailScreen />);
    expect(await screen.findByText("Eleanor Rigby")).toBeTruthy();
    fireEvent(screen.getByTestId("client-detail-pager"), "layout", {
      nativeEvent: { layout: { width: 320, height: 600, x: 0, y: 0 } },
    });

    fireEvent(screen.getByLabelText("Client is in care"), "valueChange", true);

    await waitFor(() => expect(mockShowErrorToast).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("Client is in care").props.value).toBe(false);
    expect(screen.getByText("Out of Care")).toBeTruthy();
  });
});
