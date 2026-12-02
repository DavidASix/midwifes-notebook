import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SQLInputValue } from "node:sqlite";
import { drizzle } from "drizzle-orm/op-sqlite";
import * as schema from "@/db/schema";
import type { DB } from "@op-engineering/op-sqlite";

/** Runs the bundled migrations against a temporary SQLite file and opens independent connections for form saves. */
export function createHistoryDatabase() {
  const { DatabaseSync } = process.getBuiltinModule(
    "node:sqlite",
  ) as typeof import("node:sqlite");
  const directory = mkdtempSync(join(tmpdir(), "history-test-"));
  const filename = join(directory, "clients.db");
  const reader = new DatabaseSync(filename);
  const migrations = join(__dirname, "../../drizzle");
  for (const file of readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    reader.exec(readFileSync(join(migrations, file), "utf8"));
  }
  return {
    reader,
    /** Supplies the subset of op-sqlite used by the Drizzle adapter. */
    open() {
      const writer = new DatabaseSync(filename);
      return drizzle(
        {
          execute: async (sql: string) => writer.exec(sql),
          executeAsync: async (sql: string, params: SQLInputValue[]) => ({
            rowsAffected: writer.prepare(sql).run(...params).changes,
          }),
          executeRawAsync: async (sql: string, params: SQLInputValue[]) => {
            const statement = writer.prepare(sql);
            statement.setReturnArrays(true);
            return statement.all(...params);
          },
          close: () => writer.close(),
        } as unknown as DB,
        { schema },
      );
    },
    close() {
      reader.close();
      rmSync(directory, { recursive: true });
    },
  };
}

/** Gives each query test a fresh database and exposes its reader for suite-specific fixtures. */
export function setupHistoryDatabase(getDb: typeof import("@/db").getDb) {
  let database: ReturnType<typeof createHistoryDatabase>;
  let connection: ReturnType<typeof database.open>;

  beforeEach(() => {
    database = createHistoryDatabase();
    connection = database.open();
    jest.mocked(getDb).mockReturnValue(connection);
  });

  afterEach(() => {
    connection.$client.close();
    database.close();
  });

  return {
    get reader() {
      return database.reader;
    },
  };
}
