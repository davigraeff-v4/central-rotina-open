import { describe, expect, it } from "vitest";
import { materializeRoutines, routineTaskId } from "@/lib/routine-materialization";
import type { Routine, Task } from "@/lib/types";

const weekdayRoutine: Routine = {
  id: "weekday",
  title: "Revisar clientes",
  cadence: "Dias úteis",
  scheduleType: "weekdays",
  time: "09:00",
  active: true,
  category: "Clientes",
};

describe("materializeRoutines", () => {
  it("cria uma tarefa determinística quando a rotina vence", () => {
    const result = materializeRoutines({ routines: [weekdayRoutine], tasks: [], executions: {}, date: "2026-07-14" });
    expect(result.created).toHaveLength(1);
    expect(result.tasks[0]).toMatchObject({
      id: routineTaskId("weekday", "2026-07-14"),
      title: "Revisar clientes",
      scheduledDate: "2026-07-14",
      scheduledTime: "09:00",
      source: "rotina",
    });
    expect(result.executions.weekday).toBe("2026-07-14");
  });

  it("não duplica uma tarefa já materializada", () => {
    const existing: Task = { id: routineTaskId("weekday", "2026-07-14"), title: "Revisar clientes", kind: "rotina", source: "rotina", priority: "media", scheduledDate: "2026-07-14", completed: false };
    const result = materializeRoutines({ routines: [weekdayRoutine], tasks: [existing], executions: {}, date: "2026-07-14" });
    expect(result.created).toHaveLength(0);
    expect(result.tasks).toEqual([existing]);
  });

  it("ignora rotinas inativas ou fora da data", () => {
    const inactive = { ...weekdayRoutine, id: "inactive", active: false };
    const result = materializeRoutines({ routines: [weekdayRoutine, inactive], tasks: [], executions: {}, date: "2026-07-12" });
    expect(result.created).toHaveLength(0);
  });
});
