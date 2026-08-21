import { NextRequest, NextResponse } from "next/server";
import { productivityService } from "@/core/services/service-factory";
import { jsonBody, queryParam, wrapHandler } from "@/shared/api-helpers";
import { parseReviewInput } from "@/shared/productivity-schemas";

export const dynamic = "force-dynamic";
export const GET = wrapHandler(async (req: NextRequest) => { const weekStart = queryParam(req, "weekStart"); if (!weekStart) return NextResponse.json({}); return NextResponse.json(productivityService.getWeeklyReview(weekStart) ?? null); });
export const POST = wrapHandler(async (req: NextRequest) => NextResponse.json(productivityService.saveWeeklyReview(parseReviewInput(await jsonBody(req))), { status: 201 }));
