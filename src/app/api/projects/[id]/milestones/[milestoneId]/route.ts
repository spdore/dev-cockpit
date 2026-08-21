import { NextRequest } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, ok, wrapHandler } from "@/shared/api-helpers";
import { parseMilestonePatch } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string; milestoneId: string }> };
export const PATCH = wrapHandler(async (req: NextRequest, { params }: Params) => { const { id, milestoneId } = await params; productivityService.updateMilestone(id, milestoneId, parseMilestonePatch(await jsonBody(req))); return ok(null, { ok: true }); });
export const DELETE = wrapHandler(async (_req: NextRequest, { params }: Params) => { const { id, milestoneId } = await params; productivityService.deleteMilestone(id, milestoneId); return ok(null, { ok: true }); });
