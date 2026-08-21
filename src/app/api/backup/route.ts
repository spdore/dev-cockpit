import { NextRequest, NextResponse } from "next/server";
import { backupService } from "@/core/services/service-factory";
import { jsonBody, wrapHandler } from "@/shared/api-helpers";

export const dynamic = "force-dynamic";
const noStoreHeaders = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
export const GET = wrapHandler(async () => NextResponse.json(backupService.exportData(), { headers: { ...noStoreHeaders, "Content-Disposition": `attachment; filename=devcockpit-backup-${new Date().toISOString().slice(0, 10)}.json` } }));
export const POST = wrapHandler(async (req: NextRequest) => { backupService.restoreData(await jsonBody(req)); return NextResponse.json({ ok: true }, { headers: noStoreHeaders }); });
