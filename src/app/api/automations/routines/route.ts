import { requireApiSession } from "@/lib/api-auth";
import { readAppState, writeAppState } from "@/lib/app-state-store";
import { initialTasks } from "@/lib/mock-data";
import { materializeRoutines } from "@/lib/routine-materialization";
import { initialRoutines } from "@/lib/routines";
import { todayIso } from "@/lib/task-dates";
import type { Routine, Task } from "@/lib/types";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const [routineState, taskState, executionState] = await Promise.all([
    readAppState("routines"),
    readAppState("tasks"),
    readAppState("routine-executions"),
  ]);
  const routines = Array.isArray(routineState.value) ? routineState.value as Routine[] : initialRoutines;
  const tasks = Array.isArray(taskState.value) ? taskState.value as Task[] : initialTasks;
  const executions = executionState.value && typeof executionState.value === "object" && !Array.isArray(executionState.value)
    ? executionState.value as Record<string, string>
    : {};
  const date = todayIso();
  const result = materializeRoutines({ routines, tasks, executions, date });

  if (result.created.length) {
    await Promise.all([
      writeAppState("tasks", result.tasks),
      writeAppState("routine-executions", result.executions),
    ]);
  }

  return NextResponse.json({ ok: true, date, created: result.created });
}
