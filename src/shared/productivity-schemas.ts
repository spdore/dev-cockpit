import type { Milestone, ProjectRisk, WeeklyReview } from "@/core/entities";
import { ValidationError } from "./errors";

function obj(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ValidationError("请求体必须是 JSON 对象");
  return value as Record<string, unknown>;
}
function text(value: unknown, field: string, required = false): string {
  if (typeof value !== "string" || (required && !value.trim())) throw new ValidationError(`${field} 必须是非空字符串`);
  return value.trim();
}
function date(value: unknown, field: string, required = false): string {
  const result = text(value, field, required);
  if (result && !/^\d{4}-\d{2}-\d{2}$/.test(result)) throw new ValidationError(`${field} 必须是 YYYY-MM-DD`);
  return result;
}

export function parseMilestoneInput(value: unknown): { title: string; description: string; targetDate: string } {
  const body = obj(value); return { title: text(body.title, "title", true), description: text(body.description ?? "", "description"), targetDate: date(body.targetDate, "targetDate", true) };
}
export function parseMilestonePatch(value: unknown): Partial<{ title: string; description: string; targetDate: string; status: Milestone["status"]; progress: number }> {
  const body = obj(value); const result: Partial<{ title: string; description: string; targetDate: string; status: Milestone["status"]; progress: number }> = {};
  if (body.title !== undefined) result.title = text(body.title, "title", true);
  if (body.description !== undefined) result.description = text(body.description, "description");
  if (body.targetDate !== undefined) result.targetDate = date(body.targetDate, "targetDate", true);
  if (body.status !== undefined && (body.status !== "open" && body.status !== "completed" && body.status !== "cancelled")) throw new ValidationError("status 无效");
  if (body.status !== undefined) result.status = body.status as Milestone["status"];
  if (body.progress !== undefined && (typeof body.progress !== "number" || body.progress < 0 || body.progress > 100)) throw new ValidationError("progress 必须在 0 到 100 之间");
  if (body.progress !== undefined) result.progress = Math.round(body.progress as number);
  if (!Object.keys(result).length) throw new ValidationError("至少提供一个要修改的字段");
  return result;
}
export function parseChecklistInput(value: unknown): { id?: string; title: string; done: boolean }[] {
  if (!Array.isArray(value)) throw new ValidationError("items 必须是数组");
  return value.map((item) => { const row = obj(item); if (row.id !== undefined && typeof row.id !== "string") throw new ValidationError("checklist.id 无效"); if (typeof row.done !== "boolean") throw new ValidationError("checklist.done 必须是布尔值"); return { id: row.id as string | undefined, title: text(row.title, "checklist.title", true), done: row.done }; }).slice(0, 100);
}
export function parseDependencyInput(value: unknown): { dependsOnTaskId: string } { const body = obj(value); return { dependsOnTaskId: text(body.dependsOnTaskId, "dependsOnTaskId", true) }; }
export function parseBlockerInput(value: unknown): { title?: string; detail?: string; status?: "open" | "resolved" } {
  const body = obj(value);
  const result: { title?: string; detail?: string; status?: "open" | "resolved" } = {};
  if (body.title !== undefined) result.title = text(body.title, "title", true);
  if (body.detail !== undefined) result.detail = text(body.detail, "detail");
  if (body.status !== undefined && body.status !== "open" && body.status !== "resolved") throw new ValidationError("status 无效");
  if (body.status !== undefined) result.status = body.status;
  if (!Object.keys(result).length) throw new ValidationError("至少提供一个要修改的字段");
  return result;
}
export function parseTimerInput(value: unknown): { note?: string } { const body = obj(value); return { note: body.note === undefined ? undefined : text(body.note, "note") }; }
export function parseRiskInput(value: unknown): Omit<ProjectRisk, "id" | "projectId"> {
  const body = obj(value); const probability = Number(body.probability ?? 3); const impact = Number(body.impact ?? 3); const status = body.status ?? "open";
  if (!Number.isInteger(probability) || probability < 1 || probability > 5 || !Number.isInteger(impact) || impact < 1 || impact > 5) throw new ValidationError("probability/impact 必须是 1 到 5");
  if (status !== "open" && status !== "monitoring" && status !== "resolved") throw new ValidationError("risk status 无效");
  return { title: text(body.title, "title", true), description: text(body.description ?? "", "description"), probability, impact, mitigation: text(body.mitigation ?? "", "mitigation"), status, owner: text(body.owner ?? "", "owner"), dueDate: body.dueDate == null ? null : date(body.dueDate, "dueDate") };
}
export function parseRiskPatch(value: unknown): Partial<Omit<ProjectRisk, "id" | "projectId">> {
  const body = obj(value); const result: Partial<Omit<ProjectRisk, "id" | "projectId">> = {};
  if (body.title !== undefined) result.title = text(body.title, "title", true);
  if (body.description !== undefined) result.description = text(body.description, "description");
  if (body.mitigation !== undefined) result.mitigation = text(body.mitigation, "mitigation");
  if (body.owner !== undefined) result.owner = text(body.owner, "owner");
  if (body.dueDate !== undefined) result.dueDate = body.dueDate == null ? null : date(body.dueDate, "dueDate");
  if (body.probability !== undefined) { const valueNumber = Number(body.probability); if (!Number.isInteger(valueNumber) || valueNumber < 1 || valueNumber > 5) throw new ValidationError("probability 必须是 1 到 5"); result.probability = valueNumber; }
  if (body.impact !== undefined) { const valueNumber = Number(body.impact); if (!Number.isInteger(valueNumber) || valueNumber < 1 || valueNumber > 5) throw new ValidationError("impact 必须是 1 到 5"); result.impact = valueNumber; }
  if (body.status !== undefined && body.status !== "open" && body.status !== "monitoring" && body.status !== "resolved") throw new ValidationError("risk status 无效");
  if (body.status !== undefined) result.status = body.status as ProjectRisk["status"];
  if (!Object.keys(result).length) throw new ValidationError("至少提供一个要修改的字段");
  return result;
}
export function parseReviewInput(value: unknown): Omit<WeeklyReview, "id"> { const body = obj(value); return { weekStart: date(body.weekStart, "weekStart", true), goals: text(body.goals ?? "", "goals"), wins: text(body.wins ?? "", "wins"), blockers: text(body.blockers ?? "", "blockers"), nextFocus: text(body.nextFocus ?? "", "nextFocus") }; }
