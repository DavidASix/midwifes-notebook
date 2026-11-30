import { pregnanciesSchema } from "../../../src/db/schema";
import { createPregnancySeedData } from "../pregnancies";

describe("createPregnancySeedData", () => {
  const clientIds = [1, 2, 3, 4, 5, 6, 7, 8];

  it("creates reproducible histories associated with the supplied client IDs", () => {
    const firstRun = createPregnancySeedData(clientIds);
    const secondRun = createPregnancySeedData(clientIds);
    const counts = clientIds.map(
      (clientId) =>
        firstRun.filter((pregnancy) => pregnancy.clientId === clientId).length,
    );

    expect(secondRun).toEqual(firstRun);
    expect(firstRun.length).toBeGreaterThan(0);
    expect(counts).toEqual([0, 0, 2, 3, 1, 4, 1, 2]);
    for (const count of counts) {
      expect(count).toBeGreaterThanOrEqual(0);
      expect(count).toBeLessThanOrEqual(4);
    }
  });

  it("only creates rows accepted by the persisted pregnancy schema", () => {
    const rows = createPregnancySeedData(clientIds);
    const timestamp = "2026-09-17T12:00:00.000Z";

    for (const [index, row] of rows.entries()) {
      expect(
        pregnanciesSchema.safeParse({
          ...row,
          id: index + 1,
          createdAt: timestamp,
          updatedAt: timestamp,
          deletedAt: null,
        }).success,
      ).toBe(true);
    }
  });

  it("keeps loss records free of live-birth-only feeding details", () => {
    const lossRecords = createPregnancySeedData(clientIds).filter(
      (pregnancy) => pregnancy.outcome !== "live_birth",
    );

    expect(lossRecords.length).toBeGreaterThan(0);
    expect(
      lossRecords.every((pregnancy) => pregnancy.feedingType === null),
    ).toBe(true);
  });
});
