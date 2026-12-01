import { getDb } from "@/db";
import { createHistoryDatabase } from "@/test-utils/history-database";
import { fetchCalendarEvents, type CalendarQuery } from "../calendar-events";

jest.mock("@/db", () => ({ getDb: jest.fn() }));

const query: CalendarQuery = {
  startDate: "2024-01-01",
  endDate: "2025-12-31",
  careScope: "in-care",
};
let database: ReturnType<typeof createHistoryDatabase>;
let connection: ReturnType<typeof database.open>;
beforeEach(() => {
  database = createHistoryDatabase();
  connection = database.open();
  jest.mocked(getDb).mockReturnValue(connection);
  database.reader.exec(`
    INSERT INTO clients (id, first_name, last_name, date_of_birth, is_active, deleted_at) VALUES
    (1, 'Ada', 'Kent', '2000-02-29', 1, NULL),
    (2, 'Ann', 'Abel', NULL, 0, NULL),
    (3, 'Bea', 'Hill', '2001-05-01', 1, '2023-01-01');
    INSERT INTO pregnancies (id, client_id, estimated_delivery_date, actual_delivery_date, event_date, outcome) VALUES
    (1, 1, '2024-02-28', '2024-02-29', '2024-03-01', 'live_birth'),
    (2, 2, '2025-07-01', NULL, '2024-02-29', 'miscarriage'),
    (3, 3, '2025-06-01', NULL, NULL, NULL);
    INSERT INTO pregnancies (client_id, estimated_delivery_date, from_counts, deleted_at) VALUES
    (1, '2025-09-01', 1, NULL), (1, '2025-08-01', 0, '2023-01-01');
  `);
});
afterEach(() => {
  connection.$client.close();
  database.close();
});

it("returns sorted distinct same-day events, annual birthdays and one selected result per eligible client", async () => {
  const events = await fetchCalendarEvents(query);
  expect(events.map((e) => [e.date, e.id])).toEqual([
    ["2024-02-29", "birthday-1-2024"],
    ["2024-02-29", "pregnancy-1"],
    ["2025-02-28", "birthday-1-2025"],
  ]);
  const all = await fetchCalendarEvents({ ...query, careScope: "all" });
  expect(all[0]).toMatchObject({
    clientId: 2,
    pregnancyId: 2,
    kind: "outcome",
    label: "Loss date",
  });
  expect(all.slice(1)).toEqual(events);
});
it("selects the pregnancy before filtering dates and picks up edits on the next read", async () => {
  database.reader.exec(
    "INSERT INTO pregnancies (id, client_id, estimated_delivery_date) VALUES (99, 1, '2026-01-01')",
  );
  expect(
    (await fetchCalendarEvents(query)).every((e) => e.kind === "birthday"),
  ).toBe(true);
  database.reader.exec(
    "UPDATE pregnancies SET estimated_delivery_date='2025-12-31' WHERE id=99",
  );
  expect((await fetchCalendarEvents(query)).at(-1)).toMatchObject({
    date: query.endDate,
    pregnancyId: 99,
    kind: "estimate",
  });
  database.reader.exec(
    "UPDATE pregnancies SET outcome='completed_unknown' WHERE id=99",
  );
  expect(
    (await fetchCalendarEvents(query)).every((e) => e.kind === "birthday"),
  ).toBe(true);
});
it("omits birthdays before birth and includes both year boundaries", async () => {
  database.reader.exec(
    "UPDATE clients SET date_of_birth='2024-12-31' WHERE id=1",
  );
  expect(
    await fetchCalendarEvents({
      ...query,
      startDate: "2023-01-01",
      endDate: "2023-12-31",
    }),
  ).toEqual([]);
  const events = await fetchCalendarEvents({
    ...query,
    startDate: "2024-12-31",
    endDate: "2025-12-31",
  });
  expect(events.map((e) => e.date)).toEqual(["2024-12-31", "2025-12-31"]);
});
