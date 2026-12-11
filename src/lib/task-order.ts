import type { Task } from "@/lib/types";
import { taskDate, timeFromLegacyLabel } from "@/lib/task-dates";

export type TaskTimeFilter = "all" | "morning" | "afternoon" | "evening" | "unscheduled";

export function sortTasksByTime(tasks: Task[]) {
  return tasks
    .map((task, index) => ({ task, index, time: timeFromLegacyLabel(task) }))
    .sort((left, right) => {
      if (!left.time && !right.time) return left.index - right.index;
      if (!left.time) return 1;
      if (!right.time) return -1;
      return left.time.localeCompare(right.time) || left.index - right.index;
    })
    .map(({ task }) => task);
}

export function matchesTaskTimeFilter(task: Task, filter: TaskTimeFilter) {
  if (filter === "all") return true;
  const time = timeFromLegacyLabel(task);
  if (filter === "unscheduled") return !time;
  if (!time) return false;

  const hour = Number(time.slice(0, 2));
  if (filter === "morning") return hour < 12;
  if (filter === "afternoon") return hour >= 12 && hour < 18;
  return hour >= 18;
}

export function moveTask(
  tasks: Task[],
  id: string,
  scheduledDate: string,
  beforeId?: string,
) {
  const sourceIndex = tasks.findIndex((task) => task.id === id);
  if (sourceIndex < 0 || beforeId === id) return tasks;

  const next = [...tasks];
  const [source] = next.splice(sourceIndex, 1);
  const moved = { ...source, scheduledDate };

  if (beforeId) {
    const targetIndex = next.findIndex((task) => task.id === beforeId);
    if (targetIndex >= 0) {
      next.splice(targetIndex, 0, moved);
      return next;
    }
  }

  let insertAt = -1;
  next.forEach((task, index) => {
    if (taskDate(task) === scheduledDate) insertAt = index + 1;
  });
  next.splice(insertAt >= 0 ? insertAt : next.length, 0, moved);
  return next;
}
