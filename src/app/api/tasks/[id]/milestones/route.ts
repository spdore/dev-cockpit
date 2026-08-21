import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, pathId, wrapHandler } from "@/shared/api-helpers";
import { ValidationError } from "@/shared/errors";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
export const PUT = wrapHandler(async (req: NextRequest, { params }: Params) => { const taskId = await pathId(params); const body = await jsonBody(req) as { milestoneIds?: unknown }; if (!Array.isArray(body.milestoneIds) || body.milestoneIds.some((id) => typeof id !== "string")) throw new ValidationError("milestoneIds 必须是字符串数组"); productivityService.setTaskMilestones(taskId, body.milestoneIds as string[]); return NextResponse.json({ ok: true }); });
