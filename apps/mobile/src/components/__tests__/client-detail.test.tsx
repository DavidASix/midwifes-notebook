import React from "react";

import {
  ClientDetailContent,
  getClientDetailTabAfterSwipe,
  getClientDetailTabForOffset,
} from "@/components/ClientDetailContent";
import { missingClientValue, type ClientRecord } from "@/lib/client-detail";
import { act, fireEvent, renderWithTheme, screen } from "@/test-utils";

let mockTab: string | undefined;
jest.mock("expo-router", () => ({
  router: { setParams: jest.fn() },
  useNavigation: () => ({ isFocused: () => true }),
  useLocalSearchParams: () => ({ tab: mockTab }),
}));

jest.mock("@/lib/toast", () => ({ showInfoToast: jest.fn() }));

jest.mock("@/components/ClientNotesPage", () => {
  const ReactForMock = jest.requireActual<typeof import("react")>("react");
  const { Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ClientNotesPage: () => ReactForMock.createElement(Text, null, "Notes"),
  };
});

jest.mock("@/components/ClientPregnanciesPage", () => {
  const ReactForMock = jest.requireActual<typeof import("react")>("react");
  const { Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ClientPregnanciesPage: () =>
      ReactForMock.createElement(Text, null, "Pregnancies"),
  };
});

jest.mock("@gorhom/bottom-sheet", () =>
  jest.requireActual("@gorhom/bottom-sheet/mock"),
);

function makeClient(overrides: Partial<ClientRecord> = {}): ClientRecord {
  return {
    id: 1,
    firstName: "Eleanor",
    lastName: "Rigby",
    middleName: "Marie",
    preferredName: "Ellie",
    address: "123 Penny Lane, Liverpool",
    primaryPhone: "519 000 0000",
    dateOfBirth: "1990-06-18",
    age: null,
    estimatedDeliveryDate: "2026-10-12",
    actualDeliveryDate: null,
    gravida: 2,
    parity: 1,
    bloodType: "A+",
    rhStatus: "+",
    gbsStatus: "-",
    deliveryMethod: null,
    tearDegree: null,
    riskFactors: "Previous postpartum hemorrhage",
    partnerName: "Paul McCartney",
    partnerRelationship: "Partner",
    partnerPhone: "+44 151 709 3000",
    partnerBloodType: "O+",
    isActive: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

function renderMeasuredDetail(client = makeClient()) {
  renderWithTheme(
    <ClientDetailContent client={client} onCareStatusChange={jest.fn()} />,
  );
  fireEvent(screen.getByTestId("client-detail-pager"), "layout", {
    nativeEvent: {
      layout: { width: 320, height: 600, x: 0, y: 0 },
    },
  });
}

describe("ClientDetailContent", () => {
  it("renders all clinical groups and distinguishes negative results from missing values", () => {
    renderMeasuredDetail();

    expect(screen.getByText("Eleanor Marie Rigby")).toBeTruthy();
    expect(screen.getByText("Ellie")).toBeTruthy();
    expect(screen.getByText("Positive")).toBeTruthy();
    expect(screen.getByText("Negative")).toBeTruthy();
    fireEvent.press(screen.getByText("G2 P1"));
    expect(jest.requireMock("@/lib/toast").showInfoToast).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringMatching(/pregnancies/i),
      expect.any(Function),
    );
    act(() => jest.requireMock("@/lib/toast").showInfoToast.mock.lastCall[2]());
    expect(
      screen.getByRole("tab", { name: "Pregnancies", selected: true }),
    ).toBeTruthy();
    expect(screen.getByText("Previous postpartum hemorrhage")).toBeTruthy();
    expect(screen.getByText("Prenatal")).toBeTruthy();
    expect(screen.getAllByText(missingClientValue).length).toBeGreaterThan(0);
  });

  it("opens the requested pregnancies tab once the pager has a width", () => {
    mockTab = "pregnancies";
    renderMeasuredDetail();
    expect(
      screen.getByRole("tab", { name: "Pregnancies", selected: true }),
    ).toBeTruthy();
    expect(
      jest.requireMock("expo-router").router.setParams,
    ).toHaveBeenCalledWith({ tab: undefined });
    mockTab = undefined;
  });

  it("uses Not recorded throughout a sparse client instead of dash sentinels", () => {
    renderMeasuredDetail(
      makeClient({
        middleName: null,
        preferredName: null,
        address: null,
        primaryPhone: null,
        dateOfBirth: null,
        age: null,
        estimatedDeliveryDate: null,
        gravida: 0,
        parity: 0,
        bloodType: null,
        rhStatus: null,
        gbsStatus: null,
        riskFactors: null,
        partnerName: null,
        partnerRelationship: null,
        partnerPhone: null,
        partnerBloodType: null,
      }),
    );

    expect(screen.getAllByText(missingClientValue).length).toBeGreaterThan(10);
    expect(screen.queryByText("-")).toBeNull();
  });

  it("keeps tab selection synchronized for taps and completed swipes", () => {
    renderMeasuredDetail();
    const clientTab = screen.getByRole("tab", { name: "Client" });
    const pregnanciesTab = screen.getByRole("tab", { name: "Pregnancies" });
    const notesTab = screen.getByRole("tab", { name: "Notes" });

    expect(clientTab.props.accessibilityState.selected).toBe(true);
    fireEvent.press(pregnanciesTab);
    expect(pregnanciesTab.props.accessibilityState.selected).toBe(true);

    fireEvent(screen.getByTestId("client-detail-pages"), "momentumScrollEnd", {
      nativeEvent: { contentOffset: { x: 640, y: 0 } },
    });
    expect(notesTab.props.accessibilityState.selected).toBe(true);
    expect(screen.getAllByText("Pregnancies").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Notes").length).toBeGreaterThan(1);
  });
});

describe("client detail navigation decisions", () => {
  it("maps pager offsets to the closest bounded tab", () => {
    expect(getClientDetailTabForOffset(-100, 320)).toBe("client");
    expect(getClientDetailTabForOffset(170, 320)).toBe("pregnancies");
    expect(getClientDetailTabForOffset(640, 320)).toBe("notes");
    expect(getClientDetailTabForOffset(2_000, 320)).toBe("notes");
    expect(getClientDetailTabForOffset(640, 0)).toBe("client");
  });

  it("moves one bounded page for deliberate swipes without stealing small drags", () => {
    expect(getClientDetailTabAfterSwipe("client", -90, 0.1, 320)).toBe(
      "pregnancies",
    );
    expect(getClientDetailTabAfterSwipe("pregnancies", -20, -0.5, 320)).toBe(
      "notes",
    );
    expect(getClientDetailTabAfterSwipe("notes", -100, -1, 320)).toBe("notes");
    expect(getClientDetailTabAfterSwipe("pregnancies", 90, 0.1, 320)).toBe(
      "client",
    );
    expect(getClientDetailTabAfterSwipe("pregnancies", 20, 0.1, 320)).toBe(
      "pregnancies",
    );
    expect(getClientDetailTabAfterSwipe("pregnancies", 90, 1, 0)).toBe(
      "pregnancies",
    );
  });
});
