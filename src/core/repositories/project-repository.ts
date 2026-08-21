/** Project data-access repository. */
import { BaseRepository } from "./base-repository";
import { mapProject } from "@/shared/mappers";
import type { Project, CreateProjectInput, UpdateProjectInput } from "@/core/entities";

export class ProjectRepository extends BaseRepository {
  findAll(options: { includeArchived?: boolean } = {}): Project[] {
    const where = options.includeArchived ? "" : "WHERE p.archived_at IS NULL";
    const rows = this.db.prepare(`
      SELECT p.*, COUNT(t.id) AS task_count,
        COALESCE(ROUND(AVG(CASE WHEN t.status = 'done' THEN 100 ELSE 0 END)), 0) AS completion_rate
      FROM projects p LEFT JOIN tasks t ON t.project_id = p.id AND t.archived_at IS NULL
      ${where} GROUP BY p.id ORDER BY p.created_at
    `).all() as Record<string, unknown>[];
    return rows.map(mapProject);
  }

  findById(id: string, options: { includeArchived?: boolean } = {}): Project | undefined {
    const archived = options.includeArchived ? "" : "AND p.archived_at IS NULL";
    const row = this.db.prepare(`
      SELECT p.*, COUNT(t.id) AS task_count,
        COALESCE(ROUND(AVG(CASE WHEN t.status = 'done' THEN 100 ELSE 0 END)), 0) AS completion_rate
      FROM projects p LEFT JOIN tasks t ON t.project_id = p.id AND t.archived_at IS NULL
      WHERE p.id = ? ${archived} GROUP BY p.id
    `).get(id) as Record<string, unknown> | undefined;
    return row ? mapProject(row) : undefined;
  }

  findFirst(): Project | undefined {
    return this.findAll()[0];
  }

  create(input: CreateProjectInput): string {
    const id = this.generateId("proj");
    this.db.prepare(`INSERT INTO projects (id,name,description,color,status,repo_url,start_date,target_date) VALUES (?,?,?,?,?,?,?,?)`)
      .run(id, input.name.trim(), input.description ?? "", input.color ?? "#8B5CF6", input.status ?? "active", input.repoUrl ?? "", input.startDate ?? null, input.targetDate ?? null);
    return id;
  }

  update(id: string, input: UpdateProjectInput): void {
    const inputMap: Record<string, unknown> = {
      name: input.name, description: input.description, color: input.color, status: input.status,
      repo_url: input.repoUrl, start_date: input.startDate, target_date: input.targetDate, archived_at: input.archivedAt,
    };
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [column, value] of Object.entries(inputMap)) {
      if (value !== undefined) { sets.push(`${column} = ?`); values.push(value); }
    }
    if (!sets.length) return;
    sets.push("updated_at = datetime('now')");
    values.push(id);
    const result = this.db.prepare(`UPDATE projects SET ${sets.join(", ")} WHERE id = ?`).run(...values);
    this.assertAffected(result, "项目");
  }

  archive(id: string): void {
    const result = this.db.prepare("UPDATE projects SET archived_at = datetime('now'), updated_at = datetime('now') WHERE id = ? AND archived_at IS NULL").run(id);
    this.assertAffected(result, "项目");
  }

  restore(id: string): void {
    const result = this.db.prepare("UPDATE projects SET archived_at = NULL, updated_at = datetime('now') WHERE id = ? AND archived_at IS NOT NULL").run(id);
    this.assertAffected(result, "项目");
  }

  delete(id: string): void {
    const result = this.db.prepare("DELETE FROM projects WHERE id = ?").run(id);
    this.assertAffected(result, "项目");
  }
}
