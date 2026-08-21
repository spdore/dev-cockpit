/**
 * Project business logic service.
 */

import type { ProjectRepository } from "@/core/repositories/project-repository";
import type { TaskRepository } from "@/core/repositories/task-repository";
import type { Project, Task, CreateProjectInput, UpdateProjectInput } from "@/core/entities";
import { NotFoundError } from "@/shared/errors";
import type { AuditRepository } from "@/core/repositories/audit-repository";

export class ProjectService {
  constructor(
    private readonly projectRepo: ProjectRepository,
    private readonly taskRepo: TaskRepository,
    private readonly auditRepo?: AuditRepository,
  ) {}

  /** List all projects with computed stats. */
  getAllProjects(options: { includeArchived?: boolean } = {}): Project[] {
    return this.projectRepo.findAll(options);
  }

  /** Get a single project with its associated tasks. */
  getProjectWithTasks(id: string): { project: Project; tasks: Task[] } {
    const project = this.projectRepo.findById(id);
    if (!project) throw new NotFoundError("项目");
    const tasks = this.taskRepo.findByProject(id);
    return { project, tasks };
  }

  /** Create a new project. */
  createProject(input: CreateProjectInput): string {
    const id = this.projectRepo.create(input);
    this.auditRepo?.record("create", "project", id, undefined, this.projectRepo.findById(id, { includeArchived: true }));
    return id;
  }

  /** Update an existing project. */
  updateProject(id: string, input: UpdateProjectInput): void {
    const before = this.projectRepo.findById(id, { includeArchived: true });
    this.projectRepo.update(id, input);
    this.auditRepo?.record("update", "project", id, before, this.projectRepo.findById(id, { includeArchived: true }));
  }

  /** Delete a project and its associated tasks. */
  deleteProject(id: string): void {
    const before = this.projectRepo.findById(id, { includeArchived: true });
    this.projectRepo.delete(id);
    this.auditRepo?.record("delete", "project", id, before, undefined);
  }

  archiveProject(id: string): void {
    this.projectRepo.archive(id);
    this.auditRepo?.record("archive", "project", id, undefined, this.projectRepo.findById(id, { includeArchived: true }));
  }

  restoreProject(id: string): void {
    this.projectRepo.restore(id);
    this.auditRepo?.record("restore", "project", id, undefined, this.projectRepo.findById(id, { includeArchived: true }));
  }
}
