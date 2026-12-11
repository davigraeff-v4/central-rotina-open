import { describe, expect, it } from "vitest";

import {
  formatRoutineSchedule,
  isRoutineDueOnDate,
  nextRoutineDate,
  routineSchedule,
} from "@/lib/routine-schedule";

describe("routine scheduling", () => {
  it.each([
    ["Toda segunda", "weekly", [1], 1],
    ["Dias úteis", "weekdays", [], 1],
    ["Dia 25 de cada mês", "monthly", [], 25],
  ])("supports the legacy cadence %s", (cadence, type, weekdays, dayOfMonth) => {
    expect(routineSchedule({ cadence })).toEqual({ type, weekdays, dayOfMonth });
  });

  it("formats and matches multiple weekdays", () => {
    const routine = { cadence: "", scheduleType: "weekly" as const, weekdays: [1, 3, 5] };
    expect(formatRoutineSchedule(routine)).toBe("Seg, Qua, Sex");
    expect(isRoutineDueOnDate(routine, new Date(2026, 6, 15, 12))).toBe(true);
    expect(isRoutineDueOnDate(routine, new Date(2026, 6, 16, 12))).toBe(false);
  });

  it.each([29, 30, 31])("uses exact monthly matching for day %i", (dayOfMonth) => {
    const routine = { cadence: "", scheduleType: "monthly" as const, dayOfMonth };
    expect(isRoutineDueOnDate(routine, new Date(2026, 0, dayOfMonth, 12))).toBe(true);
    expect(isRoutineDueOnDate(routine, new Date(2026, 1, 28, 12))).toBe(false);
  });

  it("skips months that do not contain the configured day", () => {
    const routine = { cadence: "", scheduleType: "monthly" as const, dayOfMonth: 31 };
    expect(nextRoutineDate(routine, new Date(2026, 3, 1, 12))).toEqual(new Date(2026, 4, 31, 12));
  });
});
