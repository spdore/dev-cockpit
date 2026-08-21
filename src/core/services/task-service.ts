/**
 * Task business logic service.
 */

import type { TaskRepository } from "@/core/repositories/task-repository";
import type { ProjectRepository } from "@/core/repositories/project-repository";
import type { AchievementRepository } from "@/core/repositories/achievement-repository";
import type { AuditRepository } from "@/core/repositories/audit-repository";
import type { Task, CreateTaskInput, UpdateTaskInput } from "@/core/entities";
import { NotFoundError, ValidationError } from "@/shared/errors";

export class TaskService {
  constructor(
    private readonly taskRepo: TaskRepository,
    private readonly projectRepo: ProjectRepository,
    private readonly achievementRepo?: AchievementRepository,
    private readonly auditRepo?: AuditRepository,
  ) {}

  /** List all active tasks. */
  getAllTasks(): Task[] {
    return this.taskRepo.findAll();
  }

  getTask(id: string): Task {
    const task = this.taskRepo.findById(id);
    if (!task) throw new NotFoundError("任务");
    return task;
  }

  getInboxTasks(): Task[] {
    return this.taskRepo.findInbox();
  }

  /**
   * Create a new task.
   * A task without a project is a first-class Inbox task. It is not silently
   * attached to an arbitrary project.
   */
  createTask(input: CreateTaskInput): string {
    const projectId = input.projectId?.trim() || null;
    if (projectId && !this.projectRepo.findById(projectId)) {
      throw new ValidationError("关联项目不存在或已归档");
    }
    const id = this.taskRepo.create({ ...input, projectId });
    this.auditRepo?.record("create", "task", id, undefined, this.taskRepo.findById(id, { includeArchived: true }));
    this.unlockTaskAchievements();
    return id;
  }

  /** Update an existing task. */
  updateTask(id: string, input: UpdateTaskInput): void {
    if (input.projectId !== undefined && input.projectId && !this.projectRepo.findById(input.projectId)) {
      throw new ValidationError("关联项目不存在或已归档");
    }
    const before = this.taskRepo.findById(id, { includeArchived: true });
    this.taskRepo.update(id, input);
    this.auditRepo?.record("update", "task", id, before, this.taskRepo.findById(id, { includeArchived: true }));
    this.unlockTaskAchievements();
  }

  /** Toggle task completion status. */
  toggleTask(id: string): { status: string; completedAt: string | null } {
    const before = this.taskRepo.findById(id, { includeArchived: true });
    const result = this.taskRepo.toggle(id);
    this.auditRepo?.record("toggle", "task", id, before, this.taskRepo.findById(id, { includeArchived: true }));
    this.unlockTaskAchievements();
    return result;
  }

  /** Reorder tasks in today's focus list. */
  reorderTasks(orderedIds: string[], focusDate?: string): void {
    this.taskRepo.reorder(orderedIds, focusDate);
  }

  clearFocus(taskId: string): void {
    const before = this.taskRepo.findById(taskId, { includeArchived: true });
    this.taskRepo.clearFocus(taskId);
    this.auditRepo?.record("clear_focus", "task", taskId, before, this.taskRepo.findById(taskId, { includeArchived: true }));
  }

  /** Delete a task. */
  deleteTask(id: string): void {
    const before = this.taskRepo.findById(id, { includeArchived: true });
    this.taskRepo.delete(id);
    this.auditRepo?.record("delete", "task", id, before, undefined);
  }

  private unlockTaskAchievements(): void {
    if (!this.achievementRepo) return;
    const completedTasks = this.taskRepo.findAll().filter((task) => task.status === "done").length;
    this.achievementRepo.unlockForMetrics({ completedTasks });
  }
}
