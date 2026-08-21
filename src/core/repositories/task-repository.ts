/** Task data-access repository. SQL stays here; services contain policy. */
import { BaseRepository } from "./base-repository";
import { NotFoundError } from "@/shared/errors";
import { mapTask } from "@/shared/mappers";
import type { Task, CreateTaskInput, UpdateTaskInput } from "@/core/entities";

const TASK_SELECT = `
  SELECT t.*,
    COALESCE(p.name, '收件箱') AS project_name,
    COALESCE(p.color, '#6B7280') AS project_color,
    CASE WHEN EXISTS (SELECT 1 FROM task_checklist_items c WHERE c.task_id = t.id)
      THEN (SELECT json_group_array(json_object('title', c.title, 'done', c.is_done = 1))
        FROM task_checklist_items c WHERE c.task_id = t.id ORDER BY c.position)
      ELSE COALESCE(t.subtasks, '[]') END AS checklist_items,
    COALESCE((SELECT json_group_array(tm.milestone_id)
      FROM task_milestones tm WHERE tm.task_id = t.id), '[]') AS milestone_ids
  FROM tasks t
  LEFT JOIN projects p ON p.id = t.project_id
`;

export class TaskRepository extends BaseRepository {
  findAll(options: { includeArchived?: boolean } = {}): Task[] {
    const where = options.includeArchived ? "" : "WHERE t.archived_at IS NULL";
    const rows = this.db.prepare(`${TASK_SELECT} ${where} ORDER BY t.created_at DESC`).all() as Record<string, unknown>[];
    return rows.map(mapTask);
  }

  findById(id: string, options: { includeArchived?: boolean } = {}): Task | undefined {
    const archived = options.includeArchived ? "" : "AND t.archived_at IS NULL";
    const row = this.db.prepare(`${TASK_SELECT} WHERE t.id = ? ${archived}`).get(id) as Record<string, unknown> | undefined;
    return row ? mapTask(row) : undefined;
  }

  findByProject(projectId: string): Task[] {
    const rows = this.db.prepare(`${TASK_SELECT} WHERE t.project_id = ? AND t.archived_at IS NULL ORDER BY t.created_at DESC`).all(projectId) as Record<string, unknown>[];
    return rows.map(mapTask);
  }

  findInbox(): Task[] {
    const rows = this.db.prepare(`${TASK_SELECT} WHERE t.project_id IS NULL AND t.archived_at IS NULL ORDER BY t.created_at DESC`).all() as Record<string, unknown>[];
    return rows.map(mapTask);
  }

  create(input: CreateTaskInput): string {
    const id = this.generateId("task");
    const focusDate = input.focusDate ?? (input.todayOrder != null ? new Date().toISOString().slice(0, 10) : null);
    const focusOrder = input.focusOrder ?? input.todayOrder ?? null;
    this.db.prepare(`
      INSERT INTO tasks (
        id,title,content,project_id,priority,status,start_date,due_date,tags,
        today_order,subtasks,focus_date,focus_order,estimate_minutes,remaining_minutes,started_at,updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))
    `).run(
      id, input.title.trim(), input.content ?? "", input.projectId ?? null,
      input.priority ?? "medium", input.status ?? "todo", input.startDate ?? null,
      input.dueDate ?? null, JSON.stringify(input.tags ?? []), input.todayOrder ?? null,
      input.subtasks?.length ? JSON.stringify(input.subtasks) : null, focusDate, focusOrder,
      input.estimateMinutes ?? null, input.remainingMinutes ?? input.estimateMinutes ?? null,
      input.status === "in_progress" ? new Date().toISOString() : null,
    );
    if (input.subtasks?.length) this.syncChecklist(id, input.subtasks);
    return id;
  }

  update(id: string, input: UpdateTaskInput): void {
    const current = this.db.prepare("SELECT status, completed_at FROM tasks WHERE id = ?").get(id) as { status: string; completed_at: string | null } | undefined;
    if (!current) throw new NotFoundError("任务");
    const fieldMap: Record<string, string> = {
      title: "title", content: "content", projectId: "project_id", priority: "priority", status: "status",
      startDate: "start_date", dueDate: "due_date", tags: "tags", todayOrder: "today_order",
      subtasks: "subtasks", completedAt: "completed_at", estimateMinutes: "estimate_minutes",
      remainingMinutes: "remaining_minutes", startedAt: "started_at", focusDate: "focus_date",
      focusOrder: "focus_order", archivedAt: "archived_at",
    };
    const sets: string[] = [];
    const vals: unknown[] = [];
    for (const [key, column] of Object.entries(fieldMap)) {
      const value = (input as Record<string, unknown>)[key];
      if (value === undefined) continue;
      sets.push(`${column} = ?`);
      vals.push(key === "tags" || key === "subtasks" ? JSON.stringify(value) : value);
    }
    if (input.todayOrder !== undefined && input.focusDate === undefined) {
      sets.push("focus_date = ?", "focus_order = ?");
      vals.push(input.todayOrder === null ? null : new Date().toISOString().slice(0, 10), input.todayOrder);
    }
    if (input.status === "done" && input.completedAt === undefined) {
      sets.push("completed_at = ?", "remaining_minutes = 0");
      vals.push(current.completed_at ?? new Date().toISOString());
    } else if (input.status !== undefined && input.status !== "done" && input.completedAt === undefined && current.status === "done") {
      sets.push("completed_at = NULL");
    }
    if (input.status === "in_progress" && input.startedAt === undefined) {
      sets.push("started_at = COALESCE(started_at, ?)");
      vals.push(new Date().toISOString());
    }
    sets.push("updated_at = datetime('now')");
    vals.push(id);
    this.db.prepare(`UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`).run(...vals);
    if (input.subtasks !== undefined) this.syncChecklist(id, input.subtasks ?? []);
  }

  toggle(id: string): { status: string; completedAt: string | null } {
    const row = this.db.prepare("SELECT status FROM tasks WHERE id = ? AND archived_at IS NULL").get(id) as { status: string } | undefined;
    if (!row) throw new NotFoundError("任务");
    const newStatus = row.status === "done" ? "todo" : "done";
    const completedAt = newStatus === "done" ? new Date().toISOString() : null;
    this.db.prepare("UPDATE tasks SET status = ?, completed_at = ?, remaining_minutes = CASE WHEN ? = 'done' THEN 0 ELSE remaining_minutes END, updated_at = datetime('now') WHERE id = ?")
      .run(newStatus, completedAt, newStatus, id);
    return { status: newStatus, completedAt };
  }

  reorder(orderedIds: string[], focusDate = new Date().toISOString().slice(0, 10)): void {
    const stmt = this.db.prepare("UPDATE tasks SET today_order = ?, focus_date = ?, focus_order = ?, updated_at = datetime('now') WHERE id = ? AND archived_at IS NULL");
    const tx = this.db.transaction((ids: string[]) => ids.forEach((taskId, index) => stmt.run(index, focusDate, index, taskId)));
    tx(orderedIds);
  }

  clearFocus(taskId: string): void {
    const result = this.db.prepare("UPDATE tasks SET today_order = NULL, focus_date = NULL, focus_order = NULL, updated_at = datetime('now') WHERE id = ?").run(taskId);
    this.assertAffected(result, "任务");
  }

  countOpenBlockers(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS count FROM task_blockers WHERE status = 'open'").get() as { count: number };
    return Number(row.count);
  }

  syncChecklist(taskId: string, items: { title: string; done: boolean }[]): void {
    const insert = this.db.prepare("INSERT INTO task_checklist_items (id, task_id, title, is_done, position) VALUES (?,?,?,?,?)");
    const tx = this.db.transaction((values: { title: string; done: boolean }[]) => {
      this.db.prepare("DELETE FROM task_checklist_items WHERE task_id = ?").run(taskId);
      values.filter((item) => item.title.trim()).forEach((item, position) => insert.run(this.generateId("check"), taskId, item.title.trim(), item.done ? 1 : 0, position));
    });
    tx(items);
  }

  delete(id: string): void {
    const result = this.db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
    this.assertAffected(result, "任务");
  }
}
