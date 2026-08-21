/**
 * Dashboard aggregation service.
 *
 * Combines data from multiple repositories to produce the
 * consolidated dashboard response. All task data flows
 * through the repository layer as fully-mapped Task objects.
 */

import type { TaskRepository } from "@/core/repositories/task-repository";
import type { ProjectRepository } from "@/core/repositories/project-repository";
import type { AchievementRepository } from "@/core/repositories/achievement-repository";
import type { DailySummaryRepository } from "@/core/repositories/daily-summary-repository";
import { toLocalDateString } from "@/shared/date-utils";
import type {
  DashboardData,
  Task,
  FocusTask,
  WeekStats,
  HeatmapDay,
  StatusStats,
  ActiveTask,
} from "@/core/entities";

export class DashboardService {
  constructor(
    private readonly taskRepo: TaskRepository,
    private readonly projectRepo: ProjectRepository,
    private readonly achievementRepo: AchievementRepository,
    private readonly dailySummaryRepo: DailySummaryRepository,
  ) {}

  /** Aggregate all dashboard data from repositories. */
  getDashboardData(): DashboardData {
    const allTasks = this.taskRepo.findAll();

    return {
      todayTasks:    this.buildTodayTasks(allTasks),
      weekStats:     this.buildWeekStats(allTasks),
      statusStats:   this.buildStatusStats(),
      heatmapData:   this.buildHeatmap(),
      achievements:  this.achievementRepo.findAll(),
      activeTasks:   this.buildActiveTasks(allTasks),
      attention: {
        overdue: allTasks.filter((task) => task.status !== "done" && Boolean(task.dueDate && task.dueDate < toLocalDateString(new Date()))).length,
        blocked: this.taskRepo.countOpenBlockers(),
        unplannedActive: allTasks.filter((task) => (task.status === "in_progress" || task.status === "review") && task.focusDate !== toLocalDateString(new Date())).length,
      },
    };
  }

  // ── Private helpers ──

  /**
   * Build today's focus list:
   * Explicitly selected tasks for today's date, ordered by focus_order.
   */
  private buildTodayTasks(tasks: Task[]): FocusTask[] {
    const today = toLocalDateString(new Date());
    return tasks
      .filter((task) => task.focusDate === today && task.status !== "done")
      .sort((a, b) => (a.focusOrder ?? a.todayOrder ?? 999) - (b.focusOrder ?? b.todayOrder ?? 999))
      .map((task) => task as unknown as FocusTask);
  }

  /** Compute this week's completion statistics. */
  private buildWeekStats(tasks: Task[]): WeekStats {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - (now.getDay() || 7) + 1);
    weekStart.setHours(0, 0, 0, 0);

    const thisWeekTasks = tasks.filter((task) => {
      const createdThisWeek = new Date(task.createdAt) >= weekStart;
      const completedThisWeek = Boolean(task.completedAt && new Date(task.completedAt) >= weekStart);
      return createdThisWeek || completedThisWeek;
    });

    const completed = thisWeekTasks.filter(t => t.status === "done").length;
    const inProgress = thisWeekTasks.filter(t => ["in_progress", "review"].includes(t.status)).length;
    const pending = thisWeekTasks.filter(t => !["done", "in_progress", "review"].includes(t.status)).length;
    const total = thisWeekTasks.length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Today's project activity
    const today = toLocalDateString(now);
    const todayProjects = new Map<string, { projectId: string; projectName: string; projectColor: string; completedToday: number }>();
    for (const t of tasks) {
      if (t.status === "done" && t.completedAt?.startsWith(today)) {
        const key = t.projectId ?? "inbox";
        const entry = todayProjects.get(key);
        if (entry) {
          entry.completedToday++;
        } else {
          todayProjects.set(key, {
            projectId: key,
            projectName: t.project.name,
            projectColor: t.project.color,
            completedToday: 1,
          });
        }
      }
    }

    return {
      completed,
      inProgress,
      pending,
      completionRate,
      todayProjectActivity: Array.from(todayProjects.values()),
    };
  }

  /** Build the last 90 days activity heatmap from daily work hours. */
  private buildHeatmap(): HeatmapDay[] {
    // Aggregate work hours per day from daily summaries
    const summaries = this.dailySummaryRepo.findRecent(90);
    const hoursMap = new Map<string, number>();
    for (const s of summaries) {
      hoursMap.set(s.date, (hoursMap.get(s.date) || 0) + s.workHours);
    }

    const days: HeatmapDay[] = [];
    const maxHours = Math.max(...hoursMap.values(), 1);
    for (let i = 89; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = toLocalDateString(d);
      const hours = hoursMap.get(dateStr) || 0;
      // Continuous 0–1 level based on hours relative to max
      const level = hours > 0 ? Math.min(hours / Math.max(maxHours, 8), 1) : 0;
      days.push({ date: dateStr, hours, level });
    }
    return days;
  }

  /** Build cognitive status stats from daily summaries. */
  private buildStatusStats(): StatusStats {
    const today = new Date();
    const todayStr = toLocalDateString(today);
    const todaySummary = this.dailySummaryRepo.findByDate(todayStr);

    // Calculate current week Monday–Sunday
    const dayOfWeek = today.getDay(); // 0=Sun
    const monday = new Date(today);
    monday.setDate(today.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const weekStart = toLocalDateString(monday);
    const weekEnd = toLocalDateString(sunday);

    const weekSummaries = this.dailySummaryRepo.findByDateRange(weekStart, weekEnd);
    const workHoursToday = todaySummary?.workHours ?? 0;

    return {
      workHoursToday,
      todaySummary: todaySummary ? { content: todaySummary.content, mood: todaySummary.mood } : null,
      weekSummaries,
    };
  }

  /** Build active (in-progress + review) task list for the table. */
  private buildActiveTasks(tasks: Task[]): ActiveTask[] {
    return tasks
      .filter(t => t.status === "in_progress" || t.status === "review")
      .map(t => ({
        id: t.id,
        priority: t.priority,
        project: t.project,
        title: t.title,
        status: t.status,
        dueDate: t.dueDate ?? undefined,
      }));
  }
}
