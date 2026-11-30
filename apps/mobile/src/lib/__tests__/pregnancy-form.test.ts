import type { PregnancyRecord } from "@/db/schema";
import {
  pregnancyToFormValues,
  buildPregnancyInsert,
  buildPregnancyUpdate,
} from "@/lib/pregnancy-form";
import { gramsToPoundsOunces, poundsOuncesToGrams } from "@/lib/weight";
import { getBabyAgeInDays, getEventDateLabel } from "@/lib/pregnancy-record";

function makePregnancy(
  overrides: Partial<PregnancyRecord> = {},
): PregnancyRecord {
  return {
    id: 1,
    clientId: 2,
    estimatedDeliveryDate: null,
    actualDeliveryDate: null,
    deliveryMethod: null,
    tearDegree: null,
    name: null,
    sex: null,
    eventDate: null,
    birthWeightGrams: null,
    fromCounts: false,
    gestationalAgeDays: null,
    bloodType: null,
    feedingType: null,
    riskFactors: null,
    outcome: null,
    createdAt: "2026-09-16T20:00:00.000Z",
    updatedAt: "2026-09-16T20:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("pregnancy record persistence", () => {
  it("accepts a completely blank record and normalizes every optional value to null", () => {
    expect(
      buildPregnancyInsert(2, {
        name: "   ",
        riskFactors: " ",
      }),
    ).toEqual({
      success: true,
      data: {
        clientId: 2,
        estimatedDeliveryDate: null,
        actualDeliveryDate: null,
        deliveryMethod: null,
        tearDegree: null,
        name: null,
        sex: null,
        outcome: null,
        eventDate: null,
        birthWeightGrams: null,
        gestationalAgeDays: null,
        bloodType: null,
        feedingType: null,
        riskFactors: null,
      },
    });
  });

  it("round-trips pregnancy delivery fields and clears them explicitly", () => {
    const pregnancy = makePregnancy({
      estimatedDeliveryDate: "2026-06-05",
      actualDeliveryDate: "2026-06-02",
      deliveryMethod: "SVD",
      tearDegree: 2,
    });
    expect(
      buildPregnancyUpdate(pregnancyToFormValues(pregnancy)),
    ).toMatchObject({
      success: true,
      data: {
        estimatedDeliveryDate: "2026-06-05",
        actualDeliveryDate: "2026-06-02",
        deliveryMethod: "SVD",
        tearDegree: 2,
      },
    });
    expect(buildPregnancyUpdate({})).toMatchObject({
      success: true,
      data: {
        estimatedDeliveryDate: null,
        actualDeliveryDate: null,
        deliveryMethod: null,
        tearDegree: null,
      },
    });
  });

  it("accepts future estimates but rejects impossible dates and invalid delivery choices", () => {
    expect(
      buildPregnancyUpdate({ estimatedDeliveryDate: "2999-01-01" }).success,
    ).toBe(true);
    const result = buildPregnancyUpdate({
      estimatedDeliveryDate: "2026-02-31",
      actualDeliveryDate: "2999-01-01",
      deliveryMethod: "invalid" as never,
      tearDegree: 5 as never,
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.errors).toMatchObject({
        estimatedDeliveryDate: expect.any(String),
        deliveryMethod: expect.any(String),
        tearDegree: expect.any(String),
      });
    expect(
      buildPregnancyUpdate({ actualDeliveryDate: "2999-01-01" }),
    ).toMatchObject({
      success: false,
      errors: { actualDeliveryDate: expect.any(String) },
    });
  });

  it("stores gestational weeks and days as one non-negative whole-day value", () => {
    const result = buildPregnancyUpdate({
      gestationalWeeks: 39,
      gestationalDays: 6,
    });
    expect(result).toMatchObject({
      success: true,
      data: { gestationalAgeDays: 279 },
    });
  });

  it("rejects negative numbers, out-of-range gestational days, and invalid enums", () => {
    const result = buildPregnancyUpdate({
      birthWeightGrams: -1,
      gestationalWeeks: -1,
      gestationalDays: 7,
      outcome: "delivery" as never,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toMatchObject({
        birthWeightGrams: expect.any(String),
        gestationalWeeks: expect.any(String),
        gestationalDays: expect.any(String),
        outcome: expect.any(String),
      });
    }
  });

  it("rejects a structurally valid future event date", () => {
    const result = buildPregnancyUpdate({ eventDate: "2999-01-01" });
    expect(result).toEqual({
      success: false,
      errors: { eventDate: expect.any(String) },
    });
  });

  it("maps total gestational days back to editable weeks and days", () => {
    expect(
      pregnancyToFormValues(makePregnancy({ gestationalAgeDays: 276 })),
    ).toMatchObject({ gestationalWeeks: 39, gestationalDays: 3 });
  });
});

describe("pregnancy display conversions", () => {
  it("rounds imperial entry to whole grams and converts back to tenths of an ounce", () => {
    expect(poundsOuncesToGrams(7, 8)).toBe(3402);
    expect(gramsToPoundsOunces(3402)).toEqual({ pounds: 7, ounces: 8 });
  });

  it("carries a displayed 16.0 ounces into the next pound", () => {
    expect(gramsToPoundsOunces(453)).toEqual({ pounds: 1, ounces: 0 });
  });

  it("uses outcome-sensitive date labels", () => {
    expect(getEventDateLabel("live_birth")).toBe("Birth date");
    expect(getEventDateLabel("miscarriage")).toBe("Loss date");
    expect(getEventDateLabel("stillbirth")).toBe("Loss date");
    expect(getEventDateLabel(null)).toBe("Event date");
  });

  it("derives calendar days only for live births", () => {
    const today = new Date(2026, 8, 17, 18);
    expect(
      getBabyAgeInDays(
        makePregnancy({ outcome: "live_birth", eventDate: "2026-09-15" }),
        today,
      ),
    ).toBe(2);
    expect(
      getBabyAgeInDays(
        makePregnancy({ outcome: "miscarriage", eventDate: "2026-09-15" }),
        today,
      ),
    ).toBeNull();
    expect(
      getBabyAgeInDays(
        makePregnancy({ outcome: null, eventDate: "2026-09-15" }),
        today,
      ),
    ).toBeNull();
  });
});
