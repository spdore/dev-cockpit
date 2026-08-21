import { NextRequest } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, ok, wrapHandler } from "@/shared/api-helpers";
import { parseBlockerInput } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string; blockerId: string }> };
export const PATCH = wrapHandler(async (req: NextRequest, { params }: Params) => { const { id, blockerId } = await params; productivityService.updateBlocker(id, blockerId, parseBlockerInput(await jsonBody(req))); return ok(null, { ok: true }); });
