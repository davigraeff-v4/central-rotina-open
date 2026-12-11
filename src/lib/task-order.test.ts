import { describe, expect, it } from "vitest";

import { matchesTaskTimeFilter, moveTask, sortTasksByTime } from "@/lib/task-order";
import type { Task } from "@/lib/types";

function task(id: string, scheduledDate: string): Task {
  return {
    id,
    title: id,
    kind: "fazer",
    source: "manual",
    priority: "media",
    scheduledDate,
    completed: false,
  };
}

describe("moveTask", () => {
  it("moves a task to another day after the existing tasks for that day", () => {
    const tasks = [task("a", "2026-07-14"), task("b", "2026-07-15"), task("c", "2026-07-15")];
    const result = moveTask(tasks, "a", "2026-07-15");

    expect(result.map(({ id }) => id)).toEqual(["b", "c", "a"]);
    expect(result[2].scheduledDate).toBe("2026-07-15");
  });

  it("moves a task before the requested card and updates its date", () => {
    const tasks = [task("a", "2026-07-14"), task("b", "2026-07-15"), task("c", "2026-07-15")];
    const result = moveTask(tasks, "a", "2026-07-15", "c");

    expect(result.map(({ id }) => id)).toEqual(["b", "a", "c"]);
    expect(result[1].scheduledDate).toBe("2026-07-15");
  });

  it("keeps the same array when the source does not exist or targets itself", () => {
    const tasks = [task("a", "2026-07-14")];
    expect(moveTask(tasks, "missing", "2026-07-15")).toBe(tasks);
    expect(moveTask(tasks, "a", "2026-07-15", "a")).toBe(tasks);
  });
});

describe("sortTasksByTime", () => {
  it("places earlier scheduled tasks first and unscheduled tasks last", () => {
    const tasks = [
      task("without-time", "2026-07-15"),
      { ...task("late", "2026-07-15"), scheduledTime: "18:30" },
      { ...task("early", "2026-07-15"), scheduledTime: "08:00" },
      { ...task("middle", "2026-07-15"), scheduledTime: "13:15" },
    ];

    expect(sortTasksByTime(tasks).map(({ id }) => id)).toEqual(["early", "middle", "late", "without-time"]);
    expect(tasks.map(({ id }) => id)).toEqual(["without-time", "late", "early", "middle"]);
  });

  it("keeps the existing order when times are equal or absent", () => {
    const tasks = [
      { ...task("first-timed", "2026-07-15"), scheduledTime: "09:00" },
      { ...task("second-timed", "2026-07-15"), dueLabel: "Hoje, 09:00" },
      task("first-unscheduled", "2026-07-15"),
      task("second-unscheduled", "2026-07-15"),
    ];

    expect(sortTasksByTime(tasks).map(({ id }) => id)).toEqual([
      "first-timed",
      "second-timed",
      "first-unscheduled",
      "second-unscheduled",
    ]);
  });
});

describe("matchesTaskTimeFilter", () => {
  it("filters tasks by morning, afternoon, evening, and missing time", () => {
    const morning = { ...task("morning", "2026-07-15"), scheduledTime: "08:30" };
    const afternoon = { ...task("afternoon", "2026-07-15"), scheduledTime: "12:00" };
    const evening = { ...task("evening", "2026-07-15"), scheduledTime: "18:00" };
    const unscheduled = task("unscheduled", "2026-07-15");

    expect(matchesTaskTimeFilter(morning, "morning")).toBe(true);
    expect(matchesTaskTimeFilter(morning, "afternoon")).toBe(false);
    expect(matchesTaskTimeFilter(afternoon, "afternoon")).toBe(true);
    expect(matchesTaskTimeFilter(evening, "evening")).toBe(true);
    expect(matchesTaskTimeFilter(unscheduled, "unscheduled")).toBe(true);
    expect(matchesTaskTimeFilter(unscheduled, "morning")).toBe(false);
  });
});
