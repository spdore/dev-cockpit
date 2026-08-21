/**
 * /api/daily-summary — Read and write daily work summaries.
 *
 * GET  — Returns today's status stats and the last 7 days of summaries.
 * POST — Inserts or updates a daily summary (upsert by date).
 */

import { NextRequest, NextResponse } from "next/server";
import { dailySummaryService } from "@/core/services/service-factory";
import { jsonBody, created, queryParam, wrapHandler } from "@/shared/api-helpers";

export const dynamic = "force-dynamic";
import type { DailySummaryInput } from "@/core/entities";
import { parseDailySummaryInput } from "@/shared/schemas";
import { ValidationError } from "@/shared/errors";

/** GET /api/daily-summary — Today's summary + recent week history. */
export const GET = wrapHandler(async () => {
  const status = dailySummaryService.getStatusStats();
  return NextResponse.json(status);
});

/** POST /api/daily-summary — Insert or update today's summary. */
export const POST = wrapHandler(async (req: NextRequest) => {
  const body = parseDailySummaryInput(await jsonBody<DailySummaryInput>(req));
  const id = dailySummaryService.addOrUpdate(body);
  return created({ id });
});

/** DELETE /api/daily-summary?date=YYYY-MM-DD — Remove a record. */
export const DELETE = wrapHandler(async (req: NextRequest) => {
  const date = queryParam(req, "date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ValidationError("date 必须是 YYYY-MM-DD");
  dailySummaryService.deleteByDate(date);
  return NextResponse.json({ ok: true });
});
