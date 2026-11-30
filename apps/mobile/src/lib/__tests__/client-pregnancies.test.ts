import {
  clientsSchema,
  pregnanciesSchema,
  type PregnancyRecord,
} from "@/db/schema";
import { createPregnancySeedData } from "../../../scripts/seed/pregnancies";
import { currentPregnancy, withPregnancySummary } from "../client-pregnancies";
import { deriveClientStatus, getClientDateSummary } from "../client-list";

const client = clientsSchema.parse({
  id: 3,
  firstName: "Amina",
  lastName: "Yusuf",
  middleName: null,
  preferredName: null,
  address: null,
  primaryPhone: null,
  dateOfBirth: null,
  age: null,
  bloodType: null,
  rhStatus: null,
  gbsStatus: null,
  riskFactors: null,
  partnerName: null,
  partnerRelationship: null,
  partnerPhone: null,
  partnerBloodType: null,
  isActive: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
});
const pregnancies = createPregnancySeedData([1, 2, 3, 4, 5, 6, 7, 8]).map(
  (row, index) => pregnanciesSchema.parse({ ...row, id: index + 1 }),
);

it("derives G/P and current dates from the client's pregnancy history", () => {
  const summary = withPregnancySummary(client, pregnancies);
  expect(summary).toMatchObject({
    gravida: 2,
    parity: 1,
    estimatedDeliveryDate: "2026-10-18",
    actualDeliveryDate: null,
  });
  expect(deriveClientStatus(summary)).toBe("prenatal");
  const delivered = withPregnancySummary({ ...client, id: 4 }, pregnancies);
  expect(delivered).toMatchObject({
    gravida: 3,
    parity: 2,
    actualDeliveryDate: "2026-06-02",
    deliveryMethod: "SVD",
    tearDegree: 2,
  });
  expect(deriveClientStatus(delivered)).toBe("postpartum");
  expect(deriveClientStatus({ ...delivered, isActive: 0 })).toBe("out-of-care");
});

it("ignores archived and other-client records and recomputes after archival", () => {
  const archived = pregnancies.map((row) =>
    row.estimatedDeliveryDate === "2026-10-18"
      ? { ...row, deletedAt: "2026-09-18T12:00:00.000Z" }
      : row,
  );
  expect(withPregnancySummary(client, archived)).toMatchObject({
    gravida: 1,
    parity: 1,
    actualDeliveryDate: "2022-05-12",
  });
  expect(
    withPregnancySummary({ ...client, id: 99 }, pregnancies),
  ).toMatchObject({
    gravida: 0,
    parity: 0,
    actualDeliveryDate: null,
    estimatedDeliveryDate: null,
  });
});

it("keeps backfilled historical records from replacing the latest pregnancy", () => {
  const history = pregnancies.filter((row) => row.clientId === 3);
  const oldDelivery = { ...history[0], createdAt: "2026-09-18T12:00:00.000Z" };
  expect(
    withPregnancySummary(client, [oldDelivery, history[1]])
      .estimatedDeliveryDate,
  ).toBe("2026-10-18");
});

it("uses completed event dates instead of an earlier pregnancy's later estimate", () => {
  const earlierLoss: PregnancyRecord = {
    ...pregnancies[0],
    estimatedDeliveryDate: "2026-10-18",
    actualDeliveryDate: null,
    eventDate: "2026-03-01",
    outcome: "miscarriage",
  };
  const laterDelivery: PregnancyRecord = {
    ...pregnancies[0],
    id: 99,
    estimatedDeliveryDate: null,
    actualDeliveryDate: "2026-09-10",
    eventDate: "2026-09-10",
    outcome: "live_birth",
  };
  const summary = withPregnancySummary(client, [laterDelivery, earlierLoss]);

  expect(summary.actualDeliveryDate).toBe("2026-09-10");
  expect(deriveClientStatus(summary)).toBe("postpartum");
  expect(getClientDateSummary(summary, new Date(2026, 8, 18))).toEqual({
    dateLabel: "DD: 2026-09-10",
    postpartumLabel: "8 days postpartum",
  });
});

it("counts delivered pregnancies once, including outcomes without dates", () => {
  const outcomes: PregnancyRecord["outcome"][] = [
    "live_birth",
    "stillbirth",
    "miscarriage",
    null,
  ];
  const records = outcomes.map((outcome, index) => ({
    ...pregnancies[0],
    id: index + 1,
    eventDate: null,
    actualDeliveryDate: null,
    outcome,
  }));
  expect(withPregnancySummary(client, records)).toMatchObject({
    gravida: 4,
    parity: 2,
  });
});

it("counts an undated delivery entered from G/P while retaining the documented delivery summary", () => {
  const birth = pregnancies.find(
    (row) => row.clientId === client.id && row.actualDeliveryDate,
  )!;
  const entry: PregnancyRecord = {
    ...birth,
    id: 123,
    fromCounts: true,
    outcome: "delivery_unspecified",
    actualDeliveryDate: null,
    eventDate: null,
    estimatedDeliveryDate: null,
    createdAt: "2026-11-30T12:00:00.000Z",
  };
  expect(withPregnancySummary(client, [birth, entry])).toMatchObject({
    gravida: 2,
    parity: 2,
    actualDeliveryDate: birth.actualDeliveryDate,
  });
});

it("uses the later delivery for the summary and leaves an older blank record unconfirmed", () => {
  const birth = pregnancies.find(
    (row) => row.clientId === client.id && row.actualDeliveryDate,
  )!;
  const blank = {
    ...birth,
    id: 100,
    outcome: null,
    eventDate: null,
    actualDeliveryDate: null,
    estimatedDeliveryDate: null,
    createdAt: "2020-01-01T00:00:00.000Z",
  };
  expect(currentPregnancy([blank, birth])).toBeUndefined();
  expect(deriveClientStatus(withPregnancySummary(client, [blank, birth]))).toBe(
    "postpartum",
  );
  const generated = { ...blank, fromCounts: true };
  expect(currentPregnancy([generated, birth])).toBeUndefined();
  expect(
    deriveClientStatus(withPregnancySummary(client, [generated, birth])),
  ).toBe("postpartum");
});
