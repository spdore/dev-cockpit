/**
 * /api/settings — Read and write user settings.
 */

import { NextRequest, NextResponse } from "next/server";
import { settingsService } from "@/core/services/service-factory";
import { jsonBody, wrapHandler } from "@/shared/api-helpers";
import { parseSettingsInput } from "@/shared/schemas";

export const dynamic = "force-dynamic";

/** GET /api/settings — Public settings and masked secret metadata only. */
export const GET = wrapHandler(async () => {
  const settings = settingsService.getPublicSettings();
  return NextResponse.json(settings, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});

/** POST /api/settings — Save settings (API key encrypted). */
export const POST = wrapHandler(async (req: NextRequest) => {
  const body = parseSettingsInput(await jsonBody(req));
  settingsService.saveSettings(body);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
