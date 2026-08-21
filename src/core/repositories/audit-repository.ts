import { BaseRepository } from "./base-repository";

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string | null;
  before: unknown;
  after: unknown;
  source: string;
  createdAt: string;
}

export class AuditRepository extends BaseRepository {
  record(action: string, entityType: string, entityId: string | null, before?: unknown, after?: unknown, source = "ui"): void {
    this.db.prepare(`INSERT INTO audit_logs (id,actor,action,entity_type,entity_id,before_json,after_json,source) VALUES (?,?,?,?,?,?,?,?)`).run(
      this.generateId("audit"), "user", action, entityType, entityId,
      before === undefined ? null : JSON.stringify(before), after === undefined ? null : JSON.stringify(after), source,
    );
  }

  findRecent(limit = 100): AuditLog[] {
    const rows = this.db.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?").all(Math.max(1, Math.min(limit, 500))) as Record<string, unknown>[];
    return rows.map((row) => ({
      id: String(row.id), actor: String(row.actor ?? "user"), action: String(row.action), entityType: String(row.entity_type),
      entityId: (row.entity_id as string) ?? null, before: this.parseJson(row.before_json), after: this.parseJson(row.after_json),
      source: String(row.source ?? "ui"), createdAt: String(row.created_at),
    }));
  }

  private parseJson(value: unknown): unknown {
    if (typeof value !== "string" || !value) return null;
    try { return JSON.parse(value) as unknown; } catch { return value; }
  }
}
