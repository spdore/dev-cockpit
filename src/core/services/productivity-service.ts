import type { ProductivityRepository } from "@/core/repositories/productivity-repository";
import type { ProjectRepository } from "@/core/repositories/project-repository";
import type { TaskRepository } from "@/core/repositories/task-repository";
import type { Milestone, ProjectRisk, WeeklyReview } from "@/core/entities";
import { NotFoundError, ValidationError } from "@/shared/errors";
import type { AuditRepository } from "@/core/repositories/audit-repository";

export class ProductivityService {
  constructor(private readonly repo: ProductivityRepository, private readonly projects: ProjectRepository, private readonly tasks: TaskRepository, private readonly auditRepo?: AuditRepository) {}

  private requireProject(id: string): void { if (!this.projects.findById(id, { includeArchived: true })) throw new NotFoundError("项目"); }
  private requireTask(id: string): void { if (!this.tasks.findById(id)) throw new NotFoundError("任务"); }

  listMilestones(projectId: string) { this.requireProject(projectId); return this.repo.findMilestones(projectId); }
  createMilestone(projectId: string, input: { title: string; description?: string; targetDate: string }) { this.requireProject(projectId); if (!input.title.trim()) throw new ValidationError("里程碑标题不能为空"); const id = this.repo.createMilestone(projectId, input); this.auditRepo?.record("create", "milestone", id, undefined, { projectId, ...input }); return id; }
  updateMilestone(projectId: string, id: string, input: Partial<{ title: string; description: string; targetDate: string; status: Milestone["status"]; progress: number }>) { this.requireProject(projectId); this.repo.updateMilestone(projectId, id, input); this.auditRepo?.record("update", "milestone", id, undefined, { projectId, ...input }); }
  deleteMilestone(projectId: string, id: string) { this.requireProject(projectId); this.repo.deleteMilestone(projectId, id); this.auditRepo?.record("delete", "milestone", id, { projectId }, undefined); }

  listChecklist(taskId: string) { this.requireTask(taskId); return this.repo.findChecklist(taskId); }
  replaceChecklist(taskId: string, items: { id?: string; title: string; done: boolean }[]) { this.requireTask(taskId); const result = this.repo.replaceChecklist(taskId, items); this.auditRepo?.record("update", "checklist", taskId, undefined, result); return result; }
  setTaskMilestones(taskId: string, milestoneIds: string[]) { this.requireTask(taskId); this.repo.setTaskMilestones(taskId, milestoneIds); this.auditRepo?.record("update", "task_milestones", taskId, undefined, milestoneIds); }

  listTimeEntries(taskId: string) { this.requireTask(taskId); return this.repo.findTimeEntries(taskId); }
  startTimer(taskId: string) { this.requireTask(taskId); const result = this.repo.startTimer(taskId); this.auditRepo?.record("start", "time_entry", result.id, undefined, result); return result; }
  stopTimer(taskId: string, note?: string) { this.requireTask(taskId); const result = this.repo.stopTimer(taskId, note); this.auditRepo?.record("stop", "time_entry", result.id, undefined, result); return result; }

  listDependencies(taskId: string) { this.requireTask(taskId); return this.repo.findDependencies(taskId); }
  addDependency(taskId: string, dependsOnTaskId: string) { this.requireTask(taskId); this.requireTask(dependsOnTaskId); this.repo.addDependency(taskId, dependsOnTaskId); this.auditRepo?.record("create", "task_dependency", taskId, undefined, { taskId, dependsOnTaskId }); }
  removeDependency(taskId: string, dependsOnTaskId: string) { this.requireTask(taskId); this.requireTask(dependsOnTaskId); this.repo.removeDependency(taskId, dependsOnTaskId); this.auditRepo?.record("delete", "task_dependency", taskId, { dependsOnTaskId }, undefined); }

  listBlockers(taskId: string) { this.requireTask(taskId); return this.repo.findBlockers(taskId); }
  createBlocker(taskId: string, input: { title: string; detail?: string }) { this.requireTask(taskId); if (!input.title.trim()) throw new ValidationError("阻塞项标题不能为空"); const id = this.repo.createBlocker(taskId, input); this.auditRepo?.record("create", "blocker", id, undefined, { taskId, ...input }); return id; }
  updateBlocker(taskId: string, id: string, input: { status?: "open" | "resolved"; title?: string; detail?: string }) { this.requireTask(taskId); this.repo.updateBlocker(taskId, id, input); this.auditRepo?.record("update", "blocker", id, undefined, { taskId, ...input }); }

  listRisks(projectId: string) { this.requireProject(projectId); return this.repo.findRisks(projectId); }
  createRisk(projectId: string, input: Omit<ProjectRisk, "id" | "projectId">) { this.requireProject(projectId); const id = this.repo.createRisk(projectId, input); this.auditRepo?.record("create", "risk", id, undefined, { projectId, ...input }); return id; }
  updateRisk(projectId: string, id: string, input: Partial<Omit<ProjectRisk, "id" | "projectId">>) { this.requireProject(projectId); this.repo.updateRisk(projectId, id, input); this.auditRepo?.record("update", "risk", id, undefined, { projectId, ...input }); }
  deleteRisk(projectId: string, id: string) { this.requireProject(projectId); this.repo.deleteRisk(projectId, id); this.auditRepo?.record("delete", "risk", id, { projectId }, undefined); }

  listSnapshots(projectId: string) { this.requireProject(projectId); return this.repo.findSnapshots(projectId); }
  createSnapshot(projectId: string, date: string) { this.requireProject(projectId); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ValidationError("快照日期必须是 YYYY-MM-DD"); const result = this.repo.createSnapshot(projectId, date); this.auditRepo?.record("create", "project_snapshot", result.id, undefined, result); return result; }

  getWeeklyReview(weekStart: string) { if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) throw new ValidationError("周起始日期必须是 YYYY-MM-DD"); return this.repo.getWeeklyReview(weekStart); }
  saveWeeklyReview(input: Omit<WeeklyReview, "id">) { if (!/^\d{4}-\d{2}-\d{2}$/.test(input.weekStart)) throw new ValidationError("周起始日期必须是 YYYY-MM-DD"); const result = this.repo.saveWeeklyReview(input); this.auditRepo?.record("upsert", "weekly_review", result.id, undefined, result); return result; }
}
