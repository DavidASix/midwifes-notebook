import { getDb } from "@/db";
import { setupHistoryDatabase } from "@/test-utils/history-database";
import { fetchStatistics, formatDifference } from "../statistics";

jest.mock("@/db", () => ({ getDb: jest.fn() }));
const db = setupHistoryDatabase(getDb);

it("measures each eligible historical delivery independently across the notebook", async () => {
  db.reader.exec(`
    INSERT INTO clients (id, first_name, last_name, is_active, created_at, deleted_at) VALUES
    (1,'A','B',0,'2012-04-01T12:00:00Z',NULL),
    (2,'C','D',1,'2025-04-01T12:00:00Z',NULL),
    (3,'E','F',0,'2019-04-01T12:00:00Z','2024-01-01');
    INSERT INTO pregnancies (client_id,outcome,estimated_delivery_date,actual_delivery_date,sex,delivery_method,birth_weight_grams) VALUES
    (1,'live_birth','2012-05-01','2012-04-24','female','C-Section',3000),
    (1,'delivery_unspecified','2014-05-01','2014-05-08','unknown',NULL,3200),
    (2,'delivery_unspecified',NULL,NULL,NULL,'AVD',NULL),
    (2,'stillbirth',NULL,'2020-01-01',NULL,NULL,4500),
    (3,'live_birth',NULL,NULL,'male','SVD',4600);
    INSERT INTO pregnancies (client_id,outcome,from_counts,deleted_at) VALUES
    (2,'delivery_unspecified',1,NULL),(2,'live_birth',0,'2020-01-01');
  `);
  expect(await fetchStatistics("2025-06-01")).toMatchObject({
    total: 2,
    added: 1,
    deliveries: 3,
    pairedDates: 2,
    average: 0,
    onDueDate: 0,
    median: 3100,
    weightCount: 2,
    methods: { SVD: 0, AVD: 1, "C-Section": 1 },
    sexes: { female: 1, male: 0 },
  });
  db.reader.exec(
    "UPDATE pregnancies SET estimated_delivery_date=actual_delivery_date WHERE sex='female'",
  );
  expect(await fetchStatistics("2025-06-01")).toMatchObject({
    average: 4,
    onDueDate: 1,
  });
});

it("counts current pregnancies through day 29 once per active client", async () => {
  for (const [i, date] of [
    "2025-06-01",
    "2025-06-30",
    "2025-07-01",
    "2025-05-31",
    "2025-06-15",
  ].entries()) {
    db.reader
      .prepare(
        "INSERT INTO clients (id,first_name,last_name,is_active) VALUES (?, 'A','B',?)",
      )
      .run(i + 1, i === 4 ? 0 : 1);
    db.reader
      .prepare(
        "INSERT INTO pregnancies (client_id,estimated_delivery_date) VALUES (?,?)",
      )
      .run(i + 1, date);
  }
  db.reader.exec(
    "INSERT INTO pregnancies (client_id,estimated_delivery_date) VALUES (1,'2025-05-25')",
  );
  expect(await fetchStatistics("2025-06-01")).toMatchObject({
    total: 5,
    prenatal: 4,
    postpartum: 0,
    due: 2,
    nextDue: "2025-06-01",
    average: null,
    median: null,
  });
});

it("distinguishes early, late, exactly due and unavailable durations", () => {
  expect([null, 0, -9, 3, 14].map(formatDifference)).toEqual([
    "—",
    "0d",
    "−1w 2d",
    "+3d",
    "+2w",
  ]);
});

it("refreshes empty metrics after a first documented delivery and preserves missing fields", async () => {
  expect(await fetchStatistics("2025-04-01")).toMatchObject({
    total: 0,
    average: null,
    median: null,
    deliveries: 0,
  });
  db.reader.exec(`
    INSERT INTO clients (id, first_name,last_name) VALUES (1,'A','B');
    INSERT INTO pregnancies (client_id,outcome,actual_delivery_date,delivery_method)
    VALUES (1,'live_birth','2025-03-31','SVD');
  `);
  expect(await fetchStatistics("2025-04-01")).toMatchObject({
    total: 1,
    postpartum: 1,
    deliveries: 1,
    methods: { SVD: 1, AVD: 0, "C-Section": 0 },
    sexes: { female: 0, male: 0 },
    pairedDates: 0,
    average: null,
    weightCount: 0,
    median: null,
  });
});
