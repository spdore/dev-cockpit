/**
 * /api/tasks/[id] — Single task update and delete.
 */

import { NextRequest, NextResponse } from "next/server";
import { taskService } from "@/core/services/service-factory";
import { jsonBody, pathId, ok, wrapHandler } from "@/shared/api-helpers";
import { parseTaskInput } from "@/shared/schemas";

export const dynamic = "force-dynamic";

/** GET /api/tasks/:id — Fetch a single task. */
export const GET = wrapHandler(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const id = await pathId(params);
  return NextResponse.json(taskService.getTask(id));
});

/** PATCH /api/tasks/:id — Update a task's fields. */
export const PATCH = wrapHandler(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const id = await pathId(params);
  const body = parseTaskInput(await jsonBody(_req), true);
  taskService.updateTask(id, body);
  return ok(null, { ok: true });
});

/** DELETE /api/tasks/:id — Delete a task. */
export const DELETE = wrapHandler(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const id = await pathId(params);
  taskService.deleteTask(id);
  return ok(null, { ok: true });
});
