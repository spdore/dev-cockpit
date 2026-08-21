import { getDb } from "@/core/database/connection";
import { ValidationError } from "@/shared/errors";
import type { SettingsService } from "./settings-service";

const TABLES = ["projects", "tasks", "milestones", "task_milestones", "task_checklist_items", "time_entries", "task_dependencies", "task_blockers", "project_risks", "project_snapshots", "weekly_reviews", "achievements", "daily_summaries", "user_settings", "conversations", "chat_messages", "audit_logs"] as const;

export interface BackupPayload { format: "devcockpit-backup"; version: 1; exportedAt: string; tables: Record<string, Record<string, unknown>[]>; }

export class BackupService {
  constructor(private readonly settingsService?: Pick<SettingsService, "migrateLegacyApiKeys">) {}

  exportData(): BackupPayload {
    this.settingsService?.migrateLegacyApiKeys();
    const db = getDb(); const tables: Record<string, Record<string, unknown>[]> = {};
    for (const table of TABLES) tables[table] = db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
    return { format: "devcockpit-backup", version: 1, exportedAt: new Date().toISOString(), tables };
  }

  restoreData(value: unknown): void {
    if (!value || typeof value !== "object" || (value as { format?: unknown }).format !== "devcockpit-backup") throw new ValidationError("备份文件格式无效");
    const backup = value as Partial<BackupPayload>; if (backup.version !== 1 || !backup.tables || typeof backup.tables !== "object") throw new ValidationError("不支持的备份版本");
    for (const table of TABLES) if (!Array.isArray(backup.tables[table])) throw new ValidationError(`备份文件缺少表 ${table}`);
    const db = getDb();
    const allowedColumns = new Map(TABLES.map((table) => [table, new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((column) => column.name))]));
    const restore = db.transaction(() => {
      for (const table of [...TABLES].reverse()) db.prepare(`DELETE FROM ${table}`).run();
      for (const table of TABLES) {
        const rows = backup.tables?.[table]; if (!Array.isArray(rows) || !rows.length) continue;
        const first = rows[0];
        if (!first || typeof first !== "object" || Array.isArray(first)) throw new ValidationError(`备份表 ${table} 数据无效`);
        const columns = Object.keys(first);
        if (!columns.length || columns.some((column) => !allowedColumns.get(table)?.has(column))) throw new ValidationError(`备份表 ${table} 包含未知字段`);
        const placeholders = columns.map(() => "?").join(","); const stmt = db.prepare(`INSERT INTO ${table} (${columns.map((column) => `"${column}"`).join(",")}) VALUES (${placeholders})`);
        for (const row of rows) {
          if (!row || typeof row !== "object" || Array.isArray(row) || Object.keys(row).length !== columns.length || Object.keys(row).some((column) => !columns.includes(column))) throw new ValidationError(`备份表 ${table} 行结构不一致`);
          stmt.run(...columns.map((column) => (row as Record<string, unknown>)[column]));
        }
      }
    });
    const foreignKeysEnabled = Boolean(db.pragma("foreign_keys", { simple: true }));
    if (foreignKeysEnabled) db.pragma("foreign_keys = OFF");
    try {
      restore();
      this.settingsService?.migrateLegacyApiKeys();
    } finally {
      if (foreignKeysEnabled) db.pragma("foreign_keys = ON");
    }
  }
}
