import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, pathId, wrapHandler } from "@/shared/api-helpers";
import { parseMilestoneInput } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
export const GET = wrapHandler(async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => NextResponse.json(productivityService.listMilestones(await pathId(params))));
export const POST = wrapHandler(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => { const id = await pathId(params); const milestoneId = productivityService.createMilestone(id, parseMilestoneInput(await jsonBody(req))); return NextResponse.json({ id: milestoneId }, { status: 201 }); });
