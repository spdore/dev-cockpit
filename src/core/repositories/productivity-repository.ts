import { BaseRepository } from "./base-repository";
import { ConflictError, ValidationError } from "@/shared/errors";
import type { ChecklistItem, Milestone, ProjectRisk, ProjectSnapshot, TaskBlocker, TaskDependency, TimeEntry, WeeklyReview } from "@/core/entities";

export class ProductivityRepository extends BaseRepository {
  // ── Milestones ────────────────────────────────────────────────
  findMilestones(projectId: string): Milestone[] {
    const rows = this.db.prepare(`
      SELECT m.*, COUNT(tm.task_id) AS task_count,
        COALESCE(SUM(CASE WHEN t.status = 'done' THEN 1 ELSE 0 END),0) AS completed_task_count
      FROM milestones m
      LEFT JOIN task_milestones tm ON tm.milestone_id = m.id
      LEFT JOIN tasks t ON t.id = tm.task_id AND t.archived_at IS NULL
      WHERE m.project_id = ? GROUP BY m.id ORDER BY m.position, m.target_date
    `).all(projectId) as Record<string, unknown>[];
    return rows.map((row) => ({
      id: String(row.id), projectId: String(row.project_id), title: String(row.title), description: String(row.description ?? ""),
      targetDate: String(row.target_date), progress: Number(row.task_count) ? Math.round((Number(row.completed_task_count) / Number(row.task_count)) * 100) : Number(row.progress ?? 0),
      status: String(row.status ?? "open") as Milestone["status"], completedAt: (row.completed_at as string) ?? null, position: Number(row.position ?? 0),
      taskCount: Number(row.task_count ?? 0), completedTaskCount: Number(row.completed_task_count ?? 0),
    }));
  }

  createMilestone(projectId: string, input: { title: string; description?: string; targetDate: string }): string {
    const id = this.generateId("mile");
    const position = (this.db.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS next FROM milestones WHERE project_id = ?").get(projectId) as { next: number }).next;
    this.db.prepare("INSERT INTO milestones (id,project_id,title,description,target_date,position) VALUES (?,?,?,?,?,?)").run(id, projectId, input.title.trim(), input.description ?? "", input.targetDate, position);
    return id;
  }

  updateMilestone(projectId: string, id: string, input: Partial<{ title: string; description: string; targetDate: string; status: Milestone["status"]; progress: number }>): void {
    const map: Record<string, unknown> = { title: input.title, description: input.description, target_date: input.targetDate, status: input.status, progress: input.progress };
    const sets: string[] = []; const values: unknown[] = [];
    for (const [column, value] of Object.entries(map)) if (value !== undefined) { sets.push(`${column} = ?`); values.push(value); }
    if (input.status === "completed") sets.push("completed_at = datetime('now')");
    if (input.status && input.status !== "completed") sets.push("completed_at = NULL");
    if (!sets.length) return;
    sets.push("updated_at = datetime('now')"); values.push(id);
    const result = this.db.prepare(`UPDATE milestones SET ${sets.join(", ")} WHERE id = ? AND project_id = ?`).run(...values, projectId);
    this.assertAffected(result, "里程碑");
  }

  deleteMilestone(projectId: string, id: string): void {
    const result = this.db.prepare("DELETE FROM milestones WHERE id = ? AND project_id = ?").run(id, projectId);
    this.assertAffected(result, "里程碑");
  }

  // ── Checklist ──────────────────────────────────────────────────
  findChecklist(taskId: string): ChecklistItem[] {
    const rows = this.db.prepare("SELECT * FROM task_checklist_items WHERE task_id = ? ORDER BY position").all(taskId) as Record<string, unknown>[];
    return rows.map((row) => ({ id: String(row.id), taskId: String(row.task_id), title: String(row.title), done: Boolean(row.is_done), position: Number(row.position) }));
  }

  replaceChecklist(taskId: string, items: { id?: string; title: string; done: boolean }[]): ChecklistItem[] {
    const insert = this.db.prepare("INSERT INTO task_checklist_items (id,task_id,title,is_done,position) VALUES (?,?,?,?,?)");
    const tx = this.db.transaction(() => {
      this.db.prepare("DELETE FROM task_checklist_items WHERE task_id = ?").run(taskId);
      items.filter((item) => item.title.trim()).forEach((item, position) => insert.run(item.id || this.generateId("check"), taskId, item.title.trim(), item.done ? 1 : 0, position));
    });
    tx();
    return this.findChecklist(taskId);
  }

  setTaskMilestones(taskId: string, milestoneIds: string[]): void {
    const insert = this.db.prepare("INSERT INTO task_milestones (task_id, milestone_id) VALUES (?,?)");
    const tx = this.db.transaction((ids: string[]) => {
      const task = this.db.prepare("SELECT project_id FROM tasks WHERE id = ?").get(taskId) as { project_id: string | null } | undefined;
      if (!task) throw new ValidationError("任务不存在");
      const projectMilestones = this.db.prepare(`SELECT id FROM milestones WHERE project_id = ? AND id IN (${ids.map(() => "?").join(",") || "NULL"})`).all(task.project_id, ...ids) as { id: string }[];
      if (projectMilestones.length !== ids.length) throw new ValidationError("里程碑必须属于当前任务的项目");
      this.db.prepare("DELETE FROM task_milestones WHERE task_id = ?").run(taskId);
      ids.forEach((milestoneId) => insert.run(taskId, milestoneId));
    });
    tx(Array.from(new Set(milestoneIds)));
  }

  // ── Time tracking ─────────────────────────────────────────────
  findTimeEntries(taskId: string): TimeEntry[] {
    const rows = this.db.prepare("SELECT * FROM time_entries WHERE task_id = ? ORDER BY started_at DESC").all(taskId) as Record<string, unknown>[];
    return rows.map((row) => ({ id: String(row.id), taskId: String(row.task_id), startedAt: String(row.started_at), endedAt: (row.ended_at as string) ?? null, durationMinutes: Number(row.duration_minutes), note: String(row.note ?? "") }));
  }

  startTimer(taskId: string): TimeEntry {
    const active = this.db.prepare("SELECT * FROM time_entries WHERE task_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1").get(taskId) as Record<string, unknown> | undefined;
    if (active) return { id: String(active.id), taskId, startedAt: String(active.started_at), endedAt: null, durationMinutes: 0, note: String(active.note ?? "") };
    const startedAt = new Date().toISOString(); const id = this.generateId("time");
    this.db.prepare("INSERT INTO time_entries (id,task_id,started_at) VALUES (?,?,?)").run(id, taskId, startedAt);
    this.db.prepare("UPDATE tasks SET status = CASE WHEN status IN ('todo','inbox') THEN 'in_progress' ELSE status END, started_at = COALESCE(started_at, ?), updated_at = datetime('now') WHERE id = ?").run(startedAt, taskId);
    return { id, taskId, startedAt, endedAt: null, durationMinutes: 0, note: "" };
  }

  stopTimer(taskId: string, note = ""): TimeEntry {
    const active = this.db.prepare("SELECT * FROM time_entries WHERE task_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1").get(taskId) as Record<string, unknown> | undefined;
    if (!active) throw new ValidationError("该任务没有运行中的计时器");
    const endedAt = new Date(); const startedAt = new Date(String(active.started_at));
    const durationMinutes = Math.max(1, Math.round((endedAt.getTime() - startedAt.getTime()) / 60000));
    const endedIso = endedAt.toISOString();
    this.db.prepare("UPDATE time_entries SET ended_at = ?, duration_minutes = ?, note = ? WHERE id = ?").run(endedIso, durationMinutes, note, active.id);
    this.db.prepare("UPDATE tasks SET remaining_minutes = CASE WHEN remaining_minutes IS NULL THEN NULL ELSE MAX(0, remaining_minutes - ?) END, updated_at = datetime('now') WHERE id = ?").run(durationMinutes, taskId);
    return { id: String(active.id), taskId, startedAt: String(active.started_at), endedAt: endedIso, durationMinutes, note };
  }

  // ── Dependencies and blockers ─────────────────────────────────
  findDependencies(taskId: string): TaskDependency[] {
    const rows = this.db.prepare(`SELECT d.*, t.title AS depends_on_title, t.status AS depends_on_status FROM task_dependencies d JOIN tasks t ON t.id = d.depends_on_task_id WHERE d.task_id = ? ORDER BY d.created_at`).all(taskId) as Record<string, unknown>[];
    return rows.map((row) => ({ taskId: String(row.task_id), dependsOnTaskId: String(row.depends_on_task_id), dependsOnTitle: String(row.depends_on_title), dependsOnStatus: String(row.depends_on_status) as TaskDependency["dependsOnStatus"] }));
  }

  addDependency(taskId: string, dependsOnTaskId: string): void {
    if (taskId === dependsOnTaskId) throw new ValidationError("任务不能依赖自己");
    const reachable = this.db.prepare(`WITH RECURSIVE graph(id) AS (SELECT depends_on_task_id FROM task_dependencies WHERE task_id = ? UNION SELECT d.depends_on_task_id FROM task_dependencies d JOIN graph g ON d.task_id = g.id) SELECT 1 FROM graph WHERE id = ? LIMIT 1`).get(dependsOnTaskId, taskId);
    if (reachable) throw new ConflictError("检测到依赖循环");
    try { this.db.prepare("INSERT INTO task_dependencies (task_id, depends_on_task_id) VALUES (?,?)").run(taskId, dependsOnTaskId); } catch { throw new ConflictError("依赖关系已存在或任务不存在"); }
  }

  removeDependency(taskId: string, dependsOnTaskId: string): void {
    this.db.prepare("DELETE FROM task_dependencies WHERE task_id = ? AND depends_on_task_id = ?").run(taskId, dependsOnTaskId);
  }

  findBlockers(taskId: string): TaskBlocker[] {
    const rows = this.db.prepare("SELECT * FROM task_blockers WHERE task_id = ? ORDER BY status, created_at DESC").all(taskId) as Record<string, unknown>[];
    return rows.map((row) => ({ id: String(row.id), taskId: String(row.task_id), title: String(row.title), detail: String(row.detail ?? ""), status: String(row.status) as TaskBlocker["status"], resolvedAt: (row.resolved_at as string) ?? null }));
  }

  createBlocker(taskId: string, input: { title: string; detail?: string }): string {
    const id = this.generateId("block");
    this.db.prepare("INSERT INTO task_blockers (id,task_id,title,detail) VALUES (?,?,?,?)").run(id, taskId, input.title.trim(), input.detail ?? "");
    return id;
  }

  updateBlocker(taskId: string, id: string, input: { status?: TaskBlocker["status"]; title?: string; detail?: string }): void {
    const sets: string[] = []; const values: unknown[] = [];
    if (input.title !== undefined) { sets.push("title = ?"); values.push(input.title.trim()); }
    if (input.detail !== undefined) { sets.push("detail = ?"); values.push(input.detail); }
    if (input.status !== undefined) {
      sets.push("status = ?", input.status === "resolved" ? "resolved_at = datetime('now')" : "resolved_at = NULL");
      values.push(input.status);
    }
    if (!sets.length) return; sets.push("updated_at = datetime('now')"); values.push(id);
    const result = this.db.prepare(`UPDATE task_blockers SET ${sets.join(", ")} WHERE id = ? AND task_id = ?`).run(...values, taskId);
    this.assertAffected(result, "阻塞项");
  }

  // ── Risks ─────────────────────────────────────────────────────
  findRisks(projectId: string): ProjectRisk[] {
    const rows = this.db.prepare("SELECT * FROM project_risks WHERE project_id = ? ORDER BY status, impact * probability DESC, created_at DESC").all(projectId) as Record<string, unknown>[];
    return rows.map((row) => ({ id: String(row.id), projectId: String(row.project_id), title: String(row.title), description: String(row.description ?? ""), probability: Number(row.probability), impact: Number(row.impact), mitigation: String(row.mitigation ?? ""), status: String(row.status) as ProjectRisk["status"], owner: String(row.owner ?? ""), dueDate: (row.due_date as string) ?? null }));
  }

  createRisk(projectId: string, input: Omit<ProjectRisk, "id" | "projectId">): string {
    const id = this.generateId("risk");
    this.db.prepare("INSERT INTO project_risks (id,project_id,title,description,probability,impact,mitigation,status,owner,due_date) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id, projectId, input.title.trim(), input.description, input.probability, input.impact, input.mitigation, input.status, input.owner, input.dueDate);
    return id;
  }

  updateRisk(projectId: string, id: string, input: Partial<Omit<ProjectRisk, "id" | "projectId">>): void {
    const map: Record<string, unknown> = { title: input.title, description: input.description, probability: input.probability, impact: input.impact, mitigation: input.mitigation, status: input.status, owner: input.owner, due_date: input.dueDate };
    const sets: string[] = []; const values: unknown[] = [];
    for (const [column, value] of Object.entries(map)) if (value !== undefined) { sets.push(`${column} = ?`); values.push(value); }
    if (!sets.length) return; sets.push("updated_at = datetime('now')"); values.push(id);
    const result = this.db.prepare(`UPDATE project_risks SET ${sets.join(", ")} WHERE id = ? AND project_id = ?`).run(...values, projectId); this.assertAffected(result, "风险");
  }

  deleteRisk(projectId: string, id: string): void {
    const result = this.db.prepare("DELETE FROM project_risks WHERE id = ? AND project_id = ?").run(id, projectId);
    this.assertAffected(result, "风险");
  }

  // ── Snapshots and weekly reviews ──────────────────────────────
  createSnapshot(projectId: string, snapshotDate: string): ProjectSnapshot {
    const row = this.db.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(status='done'),0) AS completed, COALESCE(SUM(status<>'done'),0) AS open FROM tasks WHERE project_id = ? AND archived_at IS NULL`).get(projectId) as { total: number; completed: number; open: number };
    const overdue = (this.db.prepare("SELECT COUNT(*) AS count FROM tasks WHERE project_id = ? AND archived_at IS NULL AND status <> 'done' AND due_date IS NOT NULL AND due_date < ?").get(projectId, snapshotDate) as { count: number }).count;
    const blocked = (this.db.prepare("SELECT COUNT(DISTINCT b.task_id) AS count FROM task_blockers b JOIN tasks t ON t.id = b.task_id WHERE t.project_id = ? AND b.status = 'open'").get(projectId) as { count: number }).count;
    const id = this.generateId("snap"); const rate = row.total ? Math.round((row.completed / row.total) * 100) : 0;
    this.db.prepare("INSERT INTO project_snapshots (id,project_id,snapshot_date,total_tasks,completed_tasks,open_tasks,overdue_tasks,blocked_tasks,completion_rate) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(project_id,snapshot_date) DO UPDATE SET total_tasks=excluded.total_tasks,completed_tasks=excluded.completed_tasks,open_tasks=excluded.open_tasks,overdue_tasks=excluded.overdue_tasks,blocked_tasks=excluded.blocked_tasks,completion_rate=excluded.completion_rate").run(id, projectId, snapshotDate, row.total, row.completed, row.open, overdue, blocked, rate);
    const saved = this.db.prepare("SELECT * FROM project_snapshots WHERE project_id = ? AND snapshot_date = ?").get(projectId, snapshotDate) as Record<string, unknown>;
    return { id: String(saved.id), projectId, snapshotDate, totalTasks: Number(saved.total_tasks), completedTasks: Number(saved.completed_tasks), openTasks: Number(saved.open_tasks), overdueTasks: Number(saved.overdue_tasks), blockedTasks: Number(saved.blocked_tasks), completionRate: Number(saved.completion_rate) };
  }

  findSnapshots(projectId: string, limit = 30): ProjectSnapshot[] {
    const rows = this.db.prepare("SELECT * FROM project_snapshots WHERE project_id = ? ORDER BY snapshot_date DESC LIMIT ?").all(projectId, limit) as Record<string, unknown>[];
    return rows.map((row) => ({ id: String(row.id), projectId: String(row.project_id), snapshotDate: String(row.snapshot_date), totalTasks: Number(row.total_tasks), completedTasks: Number(row.completed_tasks), openTasks: Number(row.open_tasks), overdueTasks: Number(row.overdue_tasks), blockedTasks: Number(row.blocked_tasks), completionRate: Number(row.completion_rate) }));
  }

  getWeeklyReview(weekStart: string): WeeklyReview | undefined {
    const row = this.db.prepare("SELECT * FROM weekly_reviews WHERE week_start = ?").get(weekStart) as Record<string, unknown> | undefined;
    return row ? this.mapReview(row) : undefined;
  }

  saveWeeklyReview(input: Omit<WeeklyReview, "id">): WeeklyReview {
    const id = `review-${input.weekStart}`;
    this.db.prepare("INSERT INTO weekly_reviews (id,week_start,goals,wins,blockers,next_focus) VALUES (?,?,?,?,?,?) ON CONFLICT(week_start) DO UPDATE SET goals=excluded.goals,wins=excluded.wins,blockers=excluded.blockers,next_focus=excluded.next_focus,updated_at=datetime('now')").run(id, input.weekStart, input.goals, input.wins, input.blockers, input.nextFocus);
    return this.getWeeklyReview(input.weekStart)!;
  }

  private mapReview(row: Record<string, unknown>): WeeklyReview { return { id: String(row.id), weekStart: String(row.week_start), goals: String(row.goals ?? ""), wins: String(row.wins ?? ""), blockers: String(row.blockers ?? ""), nextFocus: String(row.next_focus ?? "") }; }
}
