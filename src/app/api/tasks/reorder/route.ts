/**
 * /api/tasks/reorder — Reorder today's focus list.
 */

import { NextRequest } from "next/server";
import { taskService } from "@/core/services/service-factory";
import { jsonBody, ok, wrapHandler } from "@/shared/api-helpers";
import { parseReorderInput } from "@/shared/schemas";

export const dynamic = "force-dynamic";

/** POST /api/tasks/reorder — Batch update today_order. */
export const POST = wrapHandler(async (req: NextRequest) => {
  const { orderedIds, focusDate } = parseReorderInput(await jsonBody(req));
  taskService.reorderTasks(orderedIds, focusDate);
  return ok(null, { ok: true });
});
