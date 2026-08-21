import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, pathId, wrapHandler } from "@/shared/api-helpers";
import { parseChecklistInput } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export const GET = wrapHandler(async (_req: NextRequest, { params }: Params) => NextResponse.json(productivityService.listChecklist(await pathId(params))));
export const PUT = wrapHandler(async (req: NextRequest, { params }: Params) => { const taskId = await pathId(params); const body = await jsonBody(req) as { items?: unknown }; const items = parseChecklistInput(body.items ?? body); return NextResponse.json(productivityService.replaceChecklist(taskId, items)); });
