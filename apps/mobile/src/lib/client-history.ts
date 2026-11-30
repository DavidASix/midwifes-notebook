import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import type { getDb } from "@/db";
import { pregnancies, pregnanciesSchema } from "@/db/schema";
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
