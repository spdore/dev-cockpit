/**
 * Small, explicit SQLite migration runner.
 *
 * The project intentionally does not depend on an ORM.  Every migration is
 * a transaction and is recorded in schema_migrations, so an existing local
 * database can be upgraded without silently recreating or losing data.
 */
import type Database from "better-sqlite3";

const MIGRATION_ID = "001_productivity_foundation";

type Column = { name: string; type: string; notnull: number; dflt_value: unknown; pk: number };

function columns(db: Database.Database, table: string): Column[] {
  return db.prepare(`PRAGMA table_info(${table})`).all() as Column[];
}

function hasColumn(db: Database.Database, table: string, column: string): boolean {
  return columns(db, table).some((entry) => entry.name === column);
}

function hasTable(db: Database.Database, table: string): boolean {
  return Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table));
}

function addColumn(db: Database.Database, table: string, definition: string): void {
  const column = definition.trim().split(/\s+/)[0]!;
  if (!hasColumn(db, table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
}

function createFoundationTables(db: Database.Database): void {
  addColumn(db, "projects", "archived_at TEXT");

  // Older versions made project_id NOT NULL and cascaded project deletes.
  // Rebuild the table once so Inbox tasks and safe project archiving/deletion
  // have one consistent behaviour on both fresh and existing databases.
  const taskColumns = columns(db, "tasks");
  const projectId = taskColumns.find((entry) => entry.name === "project_id");
  const requiresTaskRebuild = Boolean(projectId?.notnull) || taskColumns.length > 0 && !hasColumn(db, "tasks", "focus_date");
  if (requiresTaskRebuild) {
    db.pragma("foreign_keys = OFF");
    db.exec(`
      CREATE TABLE tasks__migration (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
        priority TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'todo',
        start_date TEXT,
        due_date TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        completed_at TEXT,
        today_order INTEGER,
        subtasks TEXT,
        focus_date TEXT,
        focus_order INTEGER,
        estimate_minutes INTEGER,
        remaining_minutes INTEGER,
        started_at TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        archived_at TEXT
      );
      INSERT INTO tasks__migration (
        id,title,content,project_id,priority,status,start_date,due_date,tags,
        created_at,completed_at,today_order,subtasks,focus_date,focus_order,
        estimate_minutes,remaining_minutes,started_at,updated_at,archived_at
      )
      SELECT id,title,content,NULLIF(project_id,''),priority,status,start_date,due_date,tags,
        created_at,completed_at,today_order,subtasks,
        CASE WHEN today_order IS NOT NULL THEN date('now') ELSE NULL END,
        today_order,NULL,NULL,NULL,datetime('now'),NULL
      FROM tasks;
      DROP TABLE tasks;
      ALTER TABLE tasks__migration RENAME TO tasks;
    `);
    db.pragma("foreign_keys = ON");
  } else {
    addColumn(db, "tasks", "focus_date TEXT");
    addColumn(db, "tasks", "focus_order INTEGER");
    addColumn(db, "tasks", "estimate_minutes INTEGER");
    addColumn(db, "tasks", "remaining_minutes INTEGER");
    addColumn(db, "tasks", "started_at TEXT");
    addColumn(db, "tasks", "updated_at TEXT NOT NULL DEFAULT (datetime('now'))");
    addColumn(db, "tasks", "archived_at TEXT");
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_tasks_focus ON tasks(focus_date, focus_order);
    CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_updated_at ON tasks(updated_at);
  `);

  addColumn(db, "milestones", "description TEXT NOT NULL DEFAULT ''");
  addColumn(db, "milestones", "status TEXT NOT NULL DEFAULT 'open'");
  addColumn(db, "milestones", "completed_at TEXT");
  addColumn(db, "milestones", "position INTEGER NOT NULL DEFAULT 0");
  addColumn(db, "milestones", "updated_at TEXT NOT NULL DEFAULT (datetime('now'))");
  addColumn(db, "milestones", "project_id TEXT");

  db.exec(`
    CREATE TABLE IF NOT EXISTS task_checklist_items (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      is_done INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_checklist_task ON task_checklist_items(task_id, position);

    CREATE TABLE IF NOT EXISTS task_milestones (
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      milestone_id TEXT NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
      PRIMARY KEY (task_id, milestone_id)
    );

    CREATE TABLE IF NOT EXISTS time_entries (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      duration_minutes INTEGER NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_time_entries_task ON time_entries(task_id, started_at);

    CREATE TABLE IF NOT EXISTS task_dependencies (
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      depends_on_task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (task_id, depends_on_task_id),
      CHECK (task_id <> depends_on_task_id)
    );

    CREATE TABLE IF NOT EXISTS task_blockers (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_risks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      probability INTEGER NOT NULL DEFAULT 3,
      impact INTEGER NOT NULL DEFAULT 3,
      mitigation TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      owner TEXT NOT NULL DEFAULT '',
      due_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_project_risks_project ON project_risks(project_id, status);

    CREATE TABLE IF NOT EXISTS project_snapshots (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      snapshot_date TEXT NOT NULL,
      total_tasks INTEGER NOT NULL DEFAULT 0,
      completed_tasks INTEGER NOT NULL DEFAULT 0,
      open_tasks INTEGER NOT NULL DEFAULT 0,
      overdue_tasks INTEGER NOT NULL DEFAULT 0,
      blocked_tasks INTEGER NOT NULL DEFAULT 0,
      completion_rate REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(project_id, snapshot_date)
    );

    CREATE TABLE IF NOT EXISTS weekly_reviews (
      id TEXT PRIMARY KEY,
      week_start TEXT NOT NULL UNIQUE,
      goals TEXT NOT NULL DEFAULT '',
      wins TEXT NOT NULL DEFAULT '',
      blockers TEXT NOT NULL DEFAULT '',
      next_focus TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL DEFAULT 'user',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      before_json TEXT,
      after_json TEXT,
      source TEXT NOT NULL DEFAULT 'ui',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
  `);

  const seed = db.prepare(`
    INSERT OR IGNORE INTO achievements (id,title,description,icon,condition_type,condition_value)
    VALUES (?,?,?,?,?,?)
  `);
  const seedAchievements = db.transaction(() => {
    seed.run("first-task", "第一步", "完成第一个任务", "🌱", "task_count", 1);
    seed.run("ten-tasks", "小有成就", "完成 10 个任务", "🚀", "task_count", 10);
    seed.run("daily-four-hours", "专注时光", "单日记录 4 小时工作", "🔥", "daily_hours", 4);
    seed.run("daily-eight-hours", "深度投入", "单日记录 8 小时工作", "🏆", "daily_hours", 8);
  });
  seedAchievements();
}

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  const applied = db.prepare("SELECT 1 FROM schema_migrations WHERE id = ?").get(MIGRATION_ID);
  const foundationReady = hasColumn(db, "tasks", "focus_date") && hasColumn(db, "tasks", "archived_at") && hasTable(db, "audit_logs");
  if (applied && foundationReady) return;

  const migrate = db.transaction(() => {
    createFoundationTables(db);
    db.prepare("INSERT OR IGNORE INTO schema_migrations (id) VALUES (?)").run(MIGRATION_ID);
  });
  migrate();
}
