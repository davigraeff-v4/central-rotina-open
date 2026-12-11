import { isRoutineDueOnDate } from "@/lib/routine-schedule";
import { parseIsoDate } from "@/lib/task-dates";
import type { Routine, Task } from "@/lib/types";

interface MaterializeRoutinesInput {
  routines: Routine[];
  tasks: Task[];
  executions: Record<string, string>;
  date: string;
}

export interface MaterializedRoutine {
  routineId: string;
  taskId: string;
  title: string;
}

export function routineTaskId(routineId: string, date: string) {
  return `routine:${routineId}:${date}`;
}

export function materializeRoutines({ routines, tasks, executions, date }: MaterializeRoutinesInput) {
  const nextTasks = [...tasks];
  const nextExecutions = { ...executions };
  const created: MaterializedRoutine[] = [];
  const targetDate = parseIsoDate(date);

  for (const routine of routines) {
    if (!routine.active || !isRoutineDueOnDate(routine, targetDate)) continue;
    const taskId = routineTaskId(routine.id, date);
    const alreadyHandled = nextExecutions[routine.id] === date || nextTasks.some((task) => task.id === taskId);
    if (alreadyHandled) continue;

    nextTasks.unshift({
      id: taskId,
      title: routine.title,
      kind: "rotina",
      source: "rotina",
      priority: "media",
      scheduledDate: date,
      scheduledTime: routine.time,
      notes: `Criada automaticamente pela rotina ${routine.title}.`,
      completed: false,
    });
    nextExecutions[routine.id] = date;
    created.push({ routineId: routine.id, taskId, title: routine.title });
  }

  return { tasks: nextTasks, executions: nextExecutions, created };
}
