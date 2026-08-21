import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, pathId, wrapHandler } from "@/shared/api-helpers";
import { parseTimerInput } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export const POST = wrapHandler(async (_req: NextRequest, { params }: Params) => { const taskId = await pathId(params); return NextResponse.json(productivityService.startTimer(taskId)); });
export const DELETE = wrapHandler(async (req: NextRequest, { params }: Params) => { const taskId = await pathId(params); const body = parseTimerInput(await jsonBody(req).catch(() => ({}))); return NextResponse.json(productivityService.stopTimer(taskId, body.note)); });
