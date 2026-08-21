import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, pathId, queryParam, wrapHandler } from "@/shared/api-helpers";
import { parseDependencyInput } from "@/shared/productivity-schemas";
import { ValidationError } from "@/shared/errors";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export const GET = wrapHandler(async (_req: NextRequest, { params }: Params) => NextResponse.json(productivityService.listDependencies(await pathId(params))));
export const POST = wrapHandler(async (req: NextRequest, { params }: Params) => { const taskId = await pathId(params); productivityService.addDependency(taskId, parseDependencyInput(await jsonBody(req)).dependsOnTaskId); return NextResponse.json({ ok: true }, { status: 201 }); });
export const DELETE = wrapHandler(async (req: NextRequest, { params }: Params) => { const taskId = await pathId(params); const dependsOn = queryParam(req, "dependsOnTaskId"); if (!dependsOn) throw new ValidationError("缺少 dependsOnTaskId"); productivityService.removeDependency(taskId, dependsOn); return NextResponse.json({ ok: true }); });
