import type { ActiveTask, FocusTask } from "@/core/entities";

const BASE = "/api";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, { headers: { "Content-Type": "application/json" }, ...options });
  const payload = await res.json().catch(() => null) as { error?: unknown; message?: string } | null;
  if (!res.ok) {
    const message = typeof payload?.error === "string" ? payload.error : typeof payload?.error === "object" && payload.error && "message" in payload.error ? String((payload.error as { message?: unknown }).message) : payload?.message;
    throw new Error(message || `请求失败（${res.status}）`);
  }
  return payload as T;
}

export interface TaskData {
  id: string; title: string; content: string;
  projectId: string | null; project: { id: string; name: string; color: string };
  priority: string; status: string;
  startDate: string | null; dueDate: string | null;
  tags: string[]; createdAt: string; completedAt: string | null;
  todayOrder: number | null;
  subtasks?: { title: string; done: boolean }[];
  focusDate?: string | null; focusOrder?: number | null;
  estimateMinutes?: number | null; remainingMinutes?: number | null;
  startedAt?: string | null;
}

export interface ProjectData {
  id: string; name: string; description: string; color: string; status: string;
  repoUrl: string; startDate: string | null; targetDate: string | null;
  taskCount: number; completionRate: number;
  archivedAt?: string | null;
}

export interface MilestoneData { id: string; projectId: string; title: string; description: string; targetDate: string; progress: number; status: string; completedAt: string | null; position: number; taskCount: number; completedTaskCount: number; }
export interface ChecklistData { id: string; taskId: string; title: string; done: boolean; position: number; }
export interface TimeEntryData { id: string; taskId: string; startedAt: string; endedAt: string | null; durationMinutes: number; note: string; }
export interface TaskDependencyData { taskId: string; dependsOnTaskId: string; dependsOnTitle: string; dependsOnStatus: string; }
export interface TaskBlockerData { id: string; taskId: string; title: string; detail: string; status: "open" | "resolved"; resolvedAt: string | null; }
export interface RiskData { id: string; projectId: string; title: string; description: string; probability: number; impact: number; mitigation: string; status: string; owner: string; dueDate: string | null; }
export interface SnapshotData { id: string; projectId: string; snapshotDate: string; totalTasks: number; completedTasks: number; openTasks: number; overdueTasks: number; blockedTasks: number; completionRate: number; }
export interface WeeklyReviewData { id: string; weekStart: string; goals: string; wins: string; blockers: string; nextFocus: string; }
export interface AuditLogData { id: string; actor: string; action: string; entityType: string; entityId: string | null; before: unknown; after: unknown; source: string; createdAt: string; }

export interface DashboardData {
  todayTasks: FocusTask[];
  weekStats: { completed: number; inProgress: number; pending: number; completionRate: number; todayProjectActivity: { projectId: string; projectName: string; projectColor: string; completedToday: number }[] };
  statusStats: { workHoursToday: number; todaySummary: { content: string; mood: string } | null; weekSummaries: { date: string; content: string; workHours: number; mood: string }[] };
  heatmapData: { date: string; hours: number; level: number }[];
  achievements: { id: string; title: string; description: string; icon: string; conditionType: string; conditionValue: number; unlockedAt: string | null }[];
  activeTasks: ActiveTask[];
  attention: { overdue: number; blocked: number; unplannedActive: number };
}

export const api = {
  getDashboard:    () => request<DashboardData>("/dashboard"),
  getTasks:        () => request<TaskData[]>("/tasks"),
  createTask:      (body: Record<string, unknown>) => request<{ id: string }>("/tasks", { method: "POST", body: JSON.stringify(body) }),
  updateTask:      (id: string, body: Record<string, unknown>) => request<{ ok: true }>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteTask:      (id: string) => request<{ ok: true }>(`/tasks/${id}`, { method: "DELETE" }),
  toggleTask:      (id: string) => request<{ status: string }>(`/tasks/${id}/toggle`, { method: "POST" }),
  reorderTasks:    (orderedIds: string[], focusDate?: string) => request<{ ok: true }>("/tasks/reorder", { method: "POST", body: JSON.stringify({ orderedIds, focusDate }) }),
  getProjects:     () => request<ProjectData[]>("/projects"),
  createProject:   (body: Record<string, unknown>) => request<{ id: string }>("/projects", { method: "POST", body: JSON.stringify(body) }),
  updateProject:   (id: string, body: Record<string, unknown>) => request<{ ok: true }>(`/projects/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteProject:   (id: string) => request<{ ok: true }>(`/projects/${id}`, { method: "DELETE" }),
  archiveProject:  (id: string, restore = false) => request<{ ok: true }>(`/projects/${id}/archive?action=${restore ? "restore" : "archive"}`, { method: "POST" }),
  getProjectTasks: (id: string) => request<{ project: ProjectData; tasks: TaskData[] }>(`/projects/${id}`),
  getMilestones:   (projectId: string) => request<MilestoneData[]>(`/projects/${projectId}/milestones`),
  createMilestone: (projectId: string, body: { title: string; description?: string; targetDate: string }) => request<{ id: string }>(`/projects/${projectId}/milestones`, { method: "POST", body: JSON.stringify(body) }),
  updateMilestone: (projectId: string, milestoneId: string, body: Record<string, unknown>) => request<{ ok: true }>(`/projects/${projectId}/milestones/${milestoneId}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteMilestone: (projectId: string, milestoneId: string) => request<{ ok: true }>(`/projects/${projectId}/milestones/${milestoneId}`, { method: "DELETE" }),
  getRisks:        (projectId: string) => request<RiskData[]>(`/projects/${projectId}/risks`),
  createRisk:      (projectId: string, body: Record<string, unknown>) => request<{ id: string }>(`/projects/${projectId}/risks`, { method: "POST", body: JSON.stringify(body) }),
  updateRisk:      (projectId: string, riskId: string, body: Record<string, unknown>) => request<{ ok: true }>(`/projects/${projectId}/risks/${riskId}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteRisk:      (projectId: string, riskId: string) => request<{ ok: true }>(`/projects/${projectId}/risks/${riskId}`, { method: "DELETE" }),
  getSnapshots:    (projectId: string) => request<SnapshotData[]>(`/projects/${projectId}/snapshots`),
  createSnapshot:  (projectId: string) => request<SnapshotData>(`/projects/${projectId}/snapshots`, { method: "POST" }),
  getChecklist:    (taskId: string) => request<ChecklistData[]>(`/tasks/${taskId}/checklist`),
  saveChecklist:   (taskId: string, items: { id?: string; title: string; done: boolean }[]) => request<ChecklistData[]>(`/tasks/${taskId}/checklist`, { method: "PUT", body: JSON.stringify({ items }) }),
  getTimeEntries:  (taskId: string) => request<TimeEntryData[]>(`/tasks/${taskId}/time-entries`),
  startTimer:      (taskId: string) => request<TimeEntryData>(`/tasks/${taskId}/timer`, { method: "POST" }),
  stopTimer:       (taskId: string, note = "") => request<TimeEntryData>(`/tasks/${taskId}/timer`, { method: "DELETE", body: JSON.stringify({ note }) }),
  getDependencies: (taskId: string) => request<TaskDependencyData[]>(`/tasks/${taskId}/dependencies`),
  addDependency:   (taskId: string, dependsOnTaskId: string) => request<{ ok: true }>(`/tasks/${taskId}/dependencies`, { method: "POST", body: JSON.stringify({ dependsOnTaskId }) }),
  removeDependency:(taskId: string, dependsOnTaskId: string) => request<{ ok: true }>(`/tasks/${taskId}/dependencies?dependsOnTaskId=${encodeURIComponent(dependsOnTaskId)}`, { method: "DELETE" }),
  getBlockers:     (taskId: string) => request<TaskBlockerData[]>(`/tasks/${taskId}/blockers`),
  createBlocker:   (taskId: string, body: { title: string; detail?: string }) => request<{ id: string }>(`/tasks/${taskId}/blockers`, { method: "POST", body: JSON.stringify(body) }),
  updateBlocker:   (taskId: string, blockerId: string, body: Record<string, unknown>) => request<{ ok: true }>(`/tasks/${taskId}/blockers/${blockerId}`, { method: "PATCH", body: JSON.stringify(body) }),
  addDailySummary: (body: { date: string; content: string; workHours: number; mood: string }) => request<{ id: string }>("/daily-summary", { method: "POST", body: JSON.stringify(body) }),
  deleteDailySummary: (date: string) => request<{ ok: true }>(`/daily-summary?date=${encodeURIComponent(date)}`, { method: "DELETE" }),
  getDailySummaries: () => request<{ workHoursToday: number; todaySummary: { content: string; mood: string } | null; weekSummaries: { date: string; content: string; workHours: number; mood: string }[] }>("/daily-summary"),
  getWeeklyReview:  (weekStart: string) => request<WeeklyReviewData | null>(`/weekly-reviews?weekStart=${encodeURIComponent(weekStart)}`),
  saveWeeklyReview: (body: Omit<WeeklyReviewData, "id">) => request<WeeklyReviewData>("/weekly-reviews", { method: "POST", body: JSON.stringify(body) }),
  getAuditLogs:    () => request<AuditLogData[]>("/audit-logs"),
};
