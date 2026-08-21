/**
 * Daily summary business logic service.
 */

import type { DailySummaryRepository } from "@/core/repositories/daily-summary-repository";
import type { StatusStats, DailySummaryInput } from "@/core/entities";
import { toLocalDateString } from "@/shared/date-utils";
import type { AchievementRepository } from "@/core/repositories/achievement-repository";
import type { AuditRepository } from "@/core/repositories/audit-repository";

export class DailySummaryService {
  constructor(private readonly summaryRepo: DailySummaryRepository, private readonly achievementRepo?: AchievementRepository, private readonly auditRepo?: AuditRepository) {}

  /** Get today's status + all summaries (for journal page). */
  getStatusStats(): StatusStats {
    const todayStr = toLocalDateString(new Date());
    const today = this.summaryRepo.findByDate(todayStr);
    const weekSummaries = this.summaryRepo.findAll();

    return {
      workHoursToday: today?.workHours ?? 0,
      todaySummary: today ? { content: today.content, mood: today.mood } : null,
      weekSummaries,
    };
  }

  /** Insert or update a daily summary. */
  addOrUpdate(input: DailySummaryInput): string {
    const before = this.summaryRepo.findByDate(input.date);
    const id = this.summaryRepo.upsert(input);
    this.auditRepo?.record("upsert", "daily_summary", id, before, this.summaryRepo.findByDate(input.date));
    this.achievementRepo?.unlockForMetrics({ dailyHours: input.workHours });
    return id;
  }

  deleteByDate(date: string): void {
    const before = this.summaryRepo.findByDate(date);
    this.summaryRepo.deleteByDate(date);
    this.auditRepo?.record("delete", "daily_summary", `ds-${date}`, before, undefined);
  }
}
