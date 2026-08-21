import { NextRequest } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, ok, wrapHandler } from "@/shared/api-helpers";
import { parseRiskPatch } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string; riskId: string }> };
export const PATCH = wrapHandler(async (req: NextRequest, { params }: Params) => { const { id, riskId } = await params; productivityService.updateRisk(id, riskId, parseRiskPatch(await jsonBody(req))); return ok(null, { ok: true }); });
export const DELETE = wrapHandler(async (_req: NextRequest, { params }: Params) => { const { id, riskId } = await params; productivityService.deleteRisk(id, riskId); return ok(null, { ok: true }); });
