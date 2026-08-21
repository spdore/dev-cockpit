import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { pathId, queryParam, wrapHandler } from "@/shared/api-helpers";
import { toLocalDateString } from "@/shared/date-utils";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export const GET = wrapHandler(async (_req: NextRequest, { params }: Params) => NextResponse.json(productivityService.listSnapshots(await pathId(params))));
export const POST = wrapHandler(async (req: NextRequest, { params }: Params) => { const projectId = await pathId(params); const date = queryParam(req, "date") ?? toLocalDateString(new Date()); return NextResponse.json(productivityService.createSnapshot(projectId, date), { status: 201 }); });
