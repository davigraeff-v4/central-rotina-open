import type { RoutineScheduleType } from "@/lib/routine-schedule";

export type TaskKind = "fazer" | "cobrar" | "validar" | "decidir" | "aguardar" | "reuniao" | "rotina";
export type TaskSource = "manual" | "rotina" | "reuniao" | "gmail" | "ekyte" | "notion";
export type TaskPriority = "alta" | "media" | "baixa";

export interface Task {
  id: string;
  title: string;
  kind: TaskKind;
  source: TaskSource;
  priority: TaskPriority;
  client?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  dueLabel?: string;
  notes?: string;
  completed: boolean;
}

export interface Routine {
  id: string;
  title: string;
  cadence: string;
  time: string;
  active: boolean;
  category: string;
  scheduleType?: RoutineScheduleType;
  weekdays?: number[];
  dayOfMonth?: number;
}

export interface ScheduleItem {
  id: string;
  time: string;
  endTime: string;
  title: string;
  type: "meeting" | "focus";
  client?: string;
}

export interface DashboardStat {
  label: string;
  value: number;
  detail: string;
  tone: "violet" | "amber" | "rose" | "emerald";
}
