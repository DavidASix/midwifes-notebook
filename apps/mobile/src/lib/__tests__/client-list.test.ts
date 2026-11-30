import {
  deriveClientStatus,
  getClientStatusFilterForOffset,
  getClientDateSummary,
  groupClientsByLastName,
  isClientVisible,
  matchesClientName,
  shouldShowClientSectionHeaders,
} from "../client-list";

describe("getClientStatusFilterForOffset", () => {
  it("selects the nearest page after a horizontal swipe", () => {
    expect(getClientStatusFilterForOffset(0, 400)).toBe("all");
    expect(getClientStatusFilterForOffset(399, 400)).toBe("prenatal");
    expect(getClientStatusFilterForOffset(810, 400)).toBe("postpartum");
  });

  it("clamps invalid offsets to an available view", () => {
    expect(getClientStatusFilterForOffset(-500, 400)).toBe("all");
    expect(getClientStatusFilterForOffset(5_000, 400)).toBe("out-of-care");
    expect(getClientStatusFilterForOffset(400, 0)).toBe("all");
  });
});

describe("groupClientsByLastName", () => {
  it("orders letter sections and clients by last name", () => {
    const sections = groupClientsByLastName([
      { firstName: "Maya", lastName: "Chen" },
      { firstName: "Claire", lastName: "Bennett" },
      { firstName: "Olivia", lastName: "Martin" },
      { firstName: "Amina", lastName: "Brown" },
    ]);

    expect(sections.map((section) => section.title)).toEqual(["B", "C", "M"]);
    expect(sections[0].data.map((client) => client.lastName)).toEqual([
      "Bennett",
      "Brown",
    ]);
  });

  it("normalizes lowercase initials and places non-letter names last", () => {
    const sections = groupClientsByLastName([
      { firstName: "One", lastName: "2-Smith" },
      { firstName: "Grace", lastName: "thompson" },
    ]);

    expect(sections.map((section) => section.title)).toEqual(["T", "#"]);
  });
});

describe("shouldShowClientSectionHeaders", () => {
  it("hides headers below ten visible clients and shows them at ten", () => {
    expect(shouldShowClientSectionHeaders(9)).toBe(false);
    expect(shouldShowClientSectionHeaders(10)).toBe(true);
  });
});

const names = {
  firstName: "Olivia",
  middleName: "Rose",
  lastName: "Martin",
  preferredName: "Liv",
  partnerName: "Jordan Martin",
};

describe("matchesClientName", () => {
  it("matches normalized client names in either display order", () => {
    expect(matchesClientName(names, "  OLIVIA   ro ")).toBe(true);
    expect(matchesClientName(names, "martin, oliv")).toBe(true);
  });

  it("includes preferred, partner, and future related pregnancy names in one search", () => {
    expect(matchesClientName(names, "liv mar")).toBe(true);
    expect(matchesClientName(names, "jordan mar")).toBe(true);
    expect(
      matchesClientName(names, "pregnancy june", ["Pregnancy June Martin"]),
    ).toBe(true);
  });

  it("keeps clients visible for an empty query and excludes unrelated names", () => {
    expect(matchesClientName(names, "   ")).toBe(true);
    expect(matchesClientName(names, "Amina")).toBe(false);
  });
});

describe("deriveClientStatus", () => {
  it("keeps inactive clients out of care even when they have a delivery date", () => {
    expect(
      deriveClientStatus({ isActive: 0, actualDeliveryDate: "2026-07-01" }),
    ).toBe("out-of-care");
  });

  it("distinguishes active prenatal and postpartum clients by delivery date", () => {
    expect(
      deriveClientStatus({ isActive: 1 as const, actualDeliveryDate: null }),
    ).toBe("prenatal");
    expect(
      deriveClientStatus({
        isActive: 1 as const,
        actualDeliveryDate: "2026-07-01",
      }),
    ).toBe("postpartum");
  });
});

describe("isClientVisible", () => {
  const prenatalOlivia = {
    ...names,
    isActive: 1 as const,
    actualDeliveryDate: null,
  };

  it("requires both the name query and selected status to match", () => {
    expect(isClientVisible(prenatalOlivia, "martin", "prenatal")).toBe(true);
    expect(isClientVisible(prenatalOlivia, "martin", "postpartum")).toBe(false);
    expect(isClientVisible(prenatalOlivia, "amina", "prenatal")).toBe(false);
  });

  it("lets the All Clients filter bypass status without bypassing search", () => {
    expect(isClientVisible(prenatalOlivia, "jordan", "all")).toBe(true);
    expect(isClientVisible(prenatalOlivia, "amina", "all")).toBe(false);
  });
});

describe("getClientDateSummary", () => {
  it("shows an EDD without postpartum metadata before delivery", () => {
    expect(
      getClientDateSummary({
        isActive: 1 as const,
        actualDeliveryDate: null,
        estimatedDeliveryDate: "2026-10-18",
      }),
    ).toEqual({ dateLabel: "EDD: 2026-10-18", postpartumLabel: null });
  });

  it("shows the delivery date and calendar days postpartum after delivery", () => {
    expect(
      getClientDateSummary(
        {
          isActive: 1 as const,
          actualDeliveryDate: "2026-07-20",
          estimatedDeliveryDate: "2026-07-22",
        },
        new Date(2026, 6, 21, 15),
      ),
    ).toEqual({
      dateLabel: "DD: 2026-07-20",
      postpartumLabel: "1 day postpartum",
    });
  });
});
