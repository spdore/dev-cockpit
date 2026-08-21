import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, pathId, wrapHandler } from "@/shared/api-helpers";
import { ValidationError } from "@/shared/errors";
import { parseBlockerInput } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export const GET = wrapHandler(async (_req: NextRequest, { params }: Params) => NextResponse.json(productivityService.listBlockers(await pathId(params))));
export const POST = wrapHandler(async (req: NextRequest, { params }: Params) => { const taskId = await pathId(params); const body = parseBlockerInput(await jsonBody(req)); if (!body.title) throw new ValidationError("缺少 title"); return NextResponse.json({ id: productivityService.createBlocker(taskId, { title: body.title, detail: body.detail }) }, { status: 201 }); });
