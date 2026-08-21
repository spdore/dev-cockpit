import { describe, expect, it, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { runMigrations } from "@/lib/db-migrations";
import { ProjectRepository } from "@/core/repositories/project-repository";
import { TaskRepository } from "@/core/repositories/task-repository";
import { ProductivityRepository } from "@/core/repositories/productivity-repository";
import { AuditRepository } from "@/core/repositories/audit-repository";
import { TaskService } from "@/core/services/task-service";

describe("productivity foundation", () => {
  let db: Database.Database;
  let projects: ProjectRepository;
  let tasks: TaskRepository;
  let productivity: ProductivityRepository;

  beforeEach(() => {
    db = new Database(":memory:");
    db.exec(fs.readFileSync(path.join(process.cwd(), "database", "schema.sql"), "utf8"));
    runMigrations(db);
    projects = new ProjectRepository(db);
    tasks = new TaskRepository(db);
    productivity = new ProductivityRepository(db);
  });

  afterEach(() => db.close());

  it("supports first-class Inbox tasks and records task audit events", () => {
    const audit = new AuditRepository(db);
    const service = new TaskService(tasks, projects, undefined, audit);
    const id = service.createTask({ title: "收集想法", projectId: null, status: "inbox" });
    expect(tasks.findById(id)?.projectId).toBeNull();
    expect(audit.findRecent(10)[0]?.action).toBe("create");
  });

  it("keeps completion timestamps and focus order consistent", () => {
    const id = tasks.create({ title: "完成验收", projectId: null, status: "todo", focusDate: "2026-08-21", focusOrder: 0 });
    expect(tasks.findById(id)?.focusDate).toBe("2026-08-21");
    expect(tasks.toggle(id).status).toBe("done");
    expect(tasks.findById(id)?.completedAt).toBeTruthy();
    expect(tasks.toggle(id).status).toBe("todo");
    expect(tasks.findById(id)?.completedAt).toBeNull();
  });

  it("persists checklist and timer entries", () => {
    const id = tasks.create({ title: "执行任务", projectId: null });
    productivity.replaceChecklist(id, [{ title: "拆分步骤", done: false }]);
    expect(productivity.findChecklist(id)[0]?.title).toBe("拆分步骤");
    const active = productivity.startTimer(id);
    expect(active.endedAt).toBeNull();
    const stopped = productivity.stopTimer(id, "完成一轮专注");
    expect(stopped.endedAt).toBeTruthy();
    expect(stopped.durationMinutes).toBeGreaterThanOrEqual(1);
  });

  it("rejects dependency cycles", () => {
    const first = tasks.create({ title: "任务 A", projectId: null });
    const second = tasks.create({ title: "任务 B", projectId: null });
    productivity.addDependency(first, second);
    expect(() => productivity.addDependency(second, first)).toThrow("依赖循环");
  });
});
