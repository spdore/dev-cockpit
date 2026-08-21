/** Runtime request schemas. They intentionally return domain DTOs, never `any`. */
import { PROJECT_STATUSES, TASK_PRIORITIES, TASK_STATUSES, type ProjectStatus, type TaskPriority, type TaskStatus } from "@/core/entities/enums";
import type { Subtask } from "@/core/entities";
import type { CreateProjectInput, CreateTaskInput, DailySummaryInput, UpdateProjectInput, UpdateTaskInput } from "@/core/entities";
import type { ChatMessageInput } from "@/core/entities";
import { ValidationError } from "./errors";

type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ValidationError("请求体必须是 JSON 对象");
  return value as JsonObject;
}

function optionalString(value: unknown, field: string, max = 5000): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new ValidationError(`${field} 必须是字符串`);
  if (value.length > max) throw new ValidationError(`${field} 长度不能超过 ${max}`);
  return value;
}

function nullableString(value: unknown, field: string, max = 5000): string | null | undefined {
  if (value === null) return null;
  return optionalString(value, field, max);
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], field: string): T | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || !allowed.includes(value as T)) throw new ValidationError(`${field} 取值无效`);
  return value as T;
}

function dateValue(value: unknown, field: string): string | null | undefined {
  const result = nullableString(value, field, 40);
  if (result && !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(result)) throw new ValidationError(`${field} 必须是 YYYY-MM-DD 或 ISO 日期`);
  return result;
}

function numberValue(value: unknown, field: string, min: number, max: number): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new ValidationError(`${field} 必须在 ${min} 到 ${max} 之间`);
  return Math.round(value);
}

function tagsValue(value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== "string" || tag.length > 50)) throw new ValidationError("tags 必须是字符串数组");
  return value.slice(0, 30) as string[];
}

function subtasksValue(value: unknown): Subtask[] | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (!Array.isArray(value)) throw new ValidationError("subtasks 必须是数组");
  return value.map((item) => {
    const row = object(item);
    const title = optionalString(row.title, "subtask.title", 300);
    if (!title?.trim()) throw new ValidationError("子任务标题不能为空");
    if (typeof row.done !== "boolean") throw new ValidationError("subtask.done 必须是布尔值");
    return { title: title.trim(), done: row.done };
  }).slice(0, 100);
}

export function parseProjectInput(value: unknown, partial?: false): CreateProjectInput;
export function parseProjectInput(value: unknown, partial: true): UpdateProjectInput;
export function parseProjectInput(value: unknown, partial = false): CreateProjectInput | UpdateProjectInput {
  const body = object(value);
  const name = optionalString(body.name, "name", 200);
  if (!partial && !name?.trim()) throw new ValidationError("项目名称不能为空");
  const result: Partial<CreateProjectInput & UpdateProjectInput> = {};
  if (name !== undefined) result.name = name.trim();
  const description = optionalString(body.description, "description"); if (description !== undefined) result.description = description;
  const color = optionalString(body.color, "color", 20); if (color !== undefined) { if (!/^#[0-9A-Fa-f]{6}$/.test(color)) throw new ValidationError("color 必须是十六进制颜色"); result.color = color; }
  const status = enumValue(body.status, PROJECT_STATUSES, "status") as ProjectStatus | undefined; if (status) result.status = status;
  const repoUrl = optionalString(body.repoUrl, "repoUrl", 1000); if (repoUrl !== undefined) result.repoUrl = repoUrl;
  const startDate = dateValue(body.startDate, "startDate"); if (startDate !== undefined) result.startDate = startDate;
  const targetDate = dateValue(body.targetDate, "targetDate"); if (targetDate !== undefined) result.targetDate = targetDate;
  const archivedAt = dateValue(body.archivedAt, "archivedAt"); if (archivedAt !== undefined) result.archivedAt = archivedAt;
  return result as CreateProjectInput | UpdateProjectInput;
}

export function parseTaskInput(value: unknown, partial?: false): CreateTaskInput;
export function parseTaskInput(value: unknown, partial: true): UpdateTaskInput;
export function parseTaskInput(value: unknown, partial = false): CreateTaskInput | UpdateTaskInput {
  const body = object(value);
  const title = optionalString(body.title, "title", 300);
  if (!partial && !title?.trim()) throw new ValidationError("任务标题不能为空");
  const result: Partial<CreateTaskInput & UpdateTaskInput> = {};
  if (title !== undefined) result.title = title.trim();
  const content = optionalString(body.content, "content"); if (content !== undefined) result.content = content;
  if (body.projectId !== undefined) {
    if (body.projectId !== null && typeof body.projectId !== "string") throw new ValidationError("projectId 必须是字符串或 null");
    result.projectId = typeof body.projectId === "string" && body.projectId.trim() ? body.projectId.trim() : null;
  }
  const priority = enumValue(body.priority, TASK_PRIORITIES, "priority") as TaskPriority | undefined; if (priority) result.priority = priority;
  const status = enumValue(body.status, TASK_STATUSES, "status") as TaskStatus | undefined; if (status) result.status = status;
  const startDate = dateValue(body.startDate, "startDate"); if (startDate !== undefined) result.startDate = startDate;
  const dueDate = dateValue(body.dueDate, "dueDate"); if (dueDate !== undefined) result.dueDate = dueDate;
  const tags = tagsValue(body.tags); if (tags !== undefined) result.tags = tags;
  const subtasks = subtasksValue(body.subtasks); if (subtasks !== undefined) result.subtasks = subtasks;
  const todayOrder = numberValue(body.todayOrder, "todayOrder", 0, 100000); if (todayOrder !== undefined) result.todayOrder = todayOrder;
  const focusOrder = numberValue(body.focusOrder, "focusOrder", 0, 100000); if (focusOrder !== undefined) result.focusOrder = focusOrder;
  const estimateMinutes = numberValue(body.estimateMinutes, "estimateMinutes", 1, 100000); if (estimateMinutes !== undefined) result.estimateMinutes = estimateMinutes;
  const remainingMinutes = numberValue(body.remainingMinutes, "remainingMinutes", 0, 100000); if (remainingMinutes !== undefined) result.remainingMinutes = remainingMinutes;
  const focusDate = dateValue(body.focusDate, "focusDate"); if (focusDate !== undefined) result.focusDate = focusDate;
  const startedAt = dateValue(body.startedAt, "startedAt"); if (startedAt !== undefined) result.startedAt = startedAt;
  const completedAt = dateValue(body.completedAt, "completedAt"); if (completedAt !== undefined) result.completedAt = completedAt;
  const archivedAt = dateValue(body.archivedAt, "archivedAt"); if (archivedAt !== undefined) result.archivedAt = archivedAt;
  return result as CreateTaskInput | UpdateTaskInput;
}

export function parseDailySummaryInput(value: unknown): DailySummaryInput {
  const body = object(value);
  const date = optionalString(body.date, "date", 10);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ValidationError("date 必须是 YYYY-MM-DD");
  const content = optionalString(body.content, "content", 20000) ?? "";
  const mood = optionalString(body.mood, "mood", 20) ?? "";
  if (typeof body.workHours !== "number" || !Number.isFinite(body.workHours) || body.workHours < 0 || body.workHours > 24) throw new ValidationError("workHours 必须在 0 到 24 之间");
  return { date, content, mood, workHours: Math.round(body.workHours * 2) / 2 };
}

export function parseReorderInput(value: unknown): { orderedIds: string[]; focusDate?: string } {
  const body = object(value);
  if (!Array.isArray(body.orderedIds) || body.orderedIds.some((id) => typeof id !== "string" || !id.trim())) throw new ValidationError("orderedIds 必须是 ID 数组");
  const focusDate = dateValue(body.focusDate, "focusDate");
  return { orderedIds: Array.from(new Set(body.orderedIds as string[])), focusDate: focusDate ?? undefined };
}

export function parseSettingsInput(value: unknown): Record<string, unknown> {
  const body = object(value);
  for (const [key, setting] of Object.entries(body)) {
    if (typeof setting !== "string" || setting.length > 10000) throw new ValidationError(`${key} 必须是字符串`);
  }
  return body;
}

export function parseChatMessageInput(value: unknown): ChatMessageInput {
  const body = object(value);
  const conversationId = optionalString(body.conversationId, "conversationId", 200);
  const content = optionalString(body.content, "content", 50000);
  const role = enumValue(body.role, ["user", "ai"] as const, "role");
  if (!conversationId || !content || !role) throw new ValidationError("conversationId、role、content 不能为空");
  if (body.executed !== undefined && typeof body.executed !== "boolean") throw new ValidationError("executed 必须是布尔值");
  const error = body.error === null ? null : optionalString(body.error, "error", 2000);
  return { conversationId, role, content, action: body.action as ChatMessageInput["action"], executed: body.executed, error };
}
