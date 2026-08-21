/**
 * /api/projects — Project list and creation.
 */

import { NextRequest, NextResponse } from "next/server";
import { projectService } from "@/core/services/service-factory";
import { jsonBody, created, queryParam, wrapHandler } from "@/shared/api-helpers";
import { parseProjectInput } from "@/shared/schemas";

export const dynamic = "force-dynamic";

/** GET /api/projects — List all projects with computed stats. */
export const GET = wrapHandler(async (req: NextRequest) => {
  const projects = projectService.getAllProjects({ includeArchived: queryParam(req, "includeArchived") === "true" });
  return NextResponse.json(projects);
});

/** POST /api/projects — Create a new project. */
export const POST = wrapHandler(async (req: NextRequest) => {
  const body = parseProjectInput(await jsonBody(req));
  const id = projectService.createProject(body);
  return created({ id });
});
