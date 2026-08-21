/**
 * /api/tasks — Task list and creation.
 */

import { NextRequest, NextResponse } from "next/server";
import { taskService } from "@/core/services/service-factory";
import { jsonBody, created, wrapHandler } from "@/shared/api-helpers";
import { parseTaskInput } from "@/shared/schemas";

export const dynamic = "force-dynamic";

/** GET /api/tasks — List all tasks with project info. */
export const GET = wrapHandler(async () => {
  const tasks = taskService.getAllTasks();
  return NextResponse.json(tasks);
});

/** POST /api/tasks — Create a new task. */
export const POST = wrapHandler(async (req: NextRequest) => {
  const body = parseTaskInput(await jsonBody(req));
  const id = taskService.createTask(body);
  return created({ id });
});
