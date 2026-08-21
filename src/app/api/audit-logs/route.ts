import { NextRequest, NextResponse } from "next/server";
import { auditRepo } from "@/core/services/service-factory";
import { queryParam, wrapHandler } from "@/shared/api-helpers";

export const dynamic = "force-dynamic";

export const GET = wrapHandler(async (req: NextRequest) => {
  const parsed = Number(queryParam(req, "limit") ?? 100);
  return NextResponse.json(auditRepo.findRecent(Number.isFinite(parsed) ? parsed : 100));
});
