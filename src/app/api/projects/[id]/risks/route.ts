import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, pathId, wrapHandler } from "@/shared/api-helpers";
import { parseRiskInput } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export const GET = wrapHandler(async (_req: NextRequest, { params }: Params) => NextResponse.json(productivityService.listRisks(await pathId(params))));
export const POST = wrapHandler(async (req: NextRequest, { params }: Params) => { const projectId = await pathId(params); const id = productivityService.createRisk(projectId, parseRiskInput(await jsonBody(req))); return NextResponse.json({ id }, { status: 201 }); });
