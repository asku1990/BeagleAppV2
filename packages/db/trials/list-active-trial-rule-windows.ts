import type { Prisma } from "@prisma/client";
import { prisma } from "@db/core/prisma";

export type ActiveTrialRuleWindowDb = {
  id: string;
  fromYmd: number | null;
  toYmd: number | null;
};

// Loads active rule windows in deterministic rule-resolution order.
export async function listActiveTrialRuleWindowsDb(
  db: Pick<Prisma.TransactionClient, "trialRuleWindow"> = prisma,
): Promise<ActiveTrialRuleWindowDb[]> {
  return db.trialRuleWindow.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      fromYmd: true,
      toYmd: true,
    },
  });
}
