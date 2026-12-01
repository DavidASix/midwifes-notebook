import { calculatePregnancyDating } from "@/lib/pregnancy-dating";

describe("pregnancy dating", () => {
  it("projects conception and LMP from a due date two years away", () => {
    expect(
      calculatePregnancyDating(
        { field: "edd", date: "2028-11-30" },
        "2026-11-30",
      ),
    ).toEqual({
      edd: "2028-11-30",
      lmp: "2028-02-24",
      conception: "2028-03-09",
      ageDays: -451,
    });
  });

  it.each([
    ["2024-02-29", "0", "0", 0],
    ["2024-03-11", "1", "4", 11],
    ["2024-11-04", "35", "4", 249],
    ["2024-12-05", "40", "", 280],
    ["2024-12-08", "40", "3", 283],
  ] as const)(
    "agrees across all entry modes on %s",
    (today, weeks, days, ageDays) => {
      const expected = {
        lmp: "2024-02-29",
        conception: "2024-03-14",
        edd: "2024-12-05",
        ageDays,
      };
      expect(
        calculatePregnancyDating({ field: "age", weeks, days }, today),
      ).toEqual(expected);
      expect(
        calculatePregnancyDating({ field: "lmp", date: expected.lmp }, today),
      ).toEqual(expected);
      expect(
        calculatePregnancyDating({ field: "edd", date: expected.edd }, today),
      ).toEqual(expected);
    },
  );

  it.each([
    ["", "7", "days"],
    ["-1", "", "weeks"],
    ["1.5", "", "weeks"],
    ["999999999", "", "weeks"],
  ])(
    "returns only a field error for weeks %s and days %s",
    (weeks, days, field) => {
      expect(
        calculatePregnancyDating({ field: "age", weeks, days }, "2026-11-30"),
      ).toEqual({ errors: { [field]: expect.any(String) } });
    },
  );

  it.each(["edd", "lmp"] as const)(
    "returns no result for a cleared %s",
    (field) => {
      expect(
        calculatePregnancyDating({ field, date: "" }, "2026-11-30"),
      ).toBeUndefined();
    },
  );

  it("distinguishes a cleared age from day zero", () => {
    expect(
      calculatePregnancyDating(
        { field: "age", weeks: "", days: "" },
        "2026-11-30",
      ),
    ).toBeUndefined();
    expect(
      calculatePregnancyDating(
        { field: "age", weeks: "", days: "0" },
        "2026-11-30",
      )?.ageDays,
    ).toBe(0);
  });
});
