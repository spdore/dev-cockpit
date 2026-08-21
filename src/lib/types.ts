/**
 * Compatibility barrel for UI code that historically imported shared types
 * from lib/types. The canonical domain definitions live in core/entities.
 */
export type {
  ProjectRef,
  Project,
  Subtask,
  FocusTask,
  WeekStats,
  HeatmapDay,
  StatusStats,
  Achievement,
  ActiveTask,
} from "@/core/entities";
