/**
 * Achievement data-access repository.
 */

import { BaseRepository } from "./base-repository";
import { mapAchievement } from "@/shared/mappers";
import type { Achievement } from "@/core/entities";

export class AchievementRepository extends BaseRepository {
  /** Retrieve all achievements, unlocked first, then by creation date. */
  findAll(): Achievement[] {
    const rows = this.db
      .prepare("SELECT * FROM achievements ORDER BY unlocked_at DESC, created_at")
      .all() as Record<string, unknown>[];
    return rows.map(mapAchievement);
  }

  /** Mark an achievement as unlocked at the given time. */
  unlock(id: string, unlockedAt: string): void {
    this.db
      .prepare("UPDATE achievements SET unlocked_at = ? WHERE id = ? AND unlocked_at IS NULL")
      .run(unlockedAt, id);
  }

  unlockForMetrics(metrics: { completedTasks?: number; dailyHours?: number }): void {
    const now = new Date().toISOString();
    for (const achievement of this.findAll()) {
      if (achievement.unlockedAt) continue;
      const actual = achievement.conditionType === "task_count" ? metrics.completedTasks ?? 0 : achievement.conditionType === "daily_hours" ? metrics.dailyHours ?? 0 : 0;
      if (actual >= achievement.conditionValue) this.unlock(achievement.id, now);
    }
  }
}
