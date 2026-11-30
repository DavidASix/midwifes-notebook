import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { openTransactionDb, type getDb } from "@/db";
import { clients, pregnancies, pregnanciesSchema } from "@/db/schema";
import { countsTowardParity, type PregnancyCounts } from "./client-pregnancies";

type Database = ReturnType<typeof getDb>;

const historySchema = pregnanciesSchema.pick({
  actualDeliveryDate: true,
  outcome: true,
});

/** Derives the displayed edit-screen totals from active pregnancies. */
export async function loadClientCounts(
  db: Database,
  clientId: number,
): Promise<PregnancyCounts> {
  const rows = await db
    .select({
      actualDeliveryDate: pregnancies.actualDeliveryDate,
      outcome: pregnancies.outcome,
    })
    .from(pregnancies)
    .where(
      and(eq(pregnancies.clientId, clientId), isNull(pregnancies.deletedAt)),
    )
    .orderBy(pregnancies.id);
  const history = historySchema.array().parse(rows);
  return {
    gravida: history.length,
    parity: history.filter(countsTowardParity).length,
  };
}

export class PregnancyCountError extends Error {}

/** Creates the client and its initial pregnancy records in a single transaction. */
export async function createClientWithHistory(
  data: typeof clients.$inferInsert,
  { gravida, parity }: PregnancyCounts,
) {
  if (gravida > 999)
    throw new PregnancyCountError("Enter up to 999 pregnancies at once.");
  const db = openTransactionDb();
  try {
    await db.$client.execute("BEGIN IMMEDIATE");
    try {
      const [row] = await db
        .insert(clients)
        .values(data)
        .returning({ id: clients.id });
      const clientId = z.int().positive().parse(row?.id);
      for (let index = 0; index < gravida; index++) {
        await db
          .insert(pregnancies)
          .values({
            clientId,
            fromCounts: true,
            outcome: index < parity ? "delivery_unspecified" : null,
          })
          .run();
      }
      await db.$client.execute("COMMIT");
    } catch (error) {
      await db.$client.execute("ROLLBACK");
      throw error;
    }
  } finally {
    db.$client.close();
  }
}
