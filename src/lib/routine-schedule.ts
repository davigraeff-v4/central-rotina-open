export type RoutineScheduleType = "daily" | "weekdays" | "weekly" | "monthly";

export interface SchedulableRoutine {
  cadence: string;
  scheduleType?: RoutineScheduleType;
  weekdays?: number[];
  dayOfMonth?: number;
}

export const weekdayOptions = [
  { value: 1, short: "Seg", long: "segunda" },
  { value: 2, short: "Ter", long: "terça" },
  { value: 3, short: "Qua", long: "quarta" },
  { value: 4, short: "Qui", long: "quinta" },
  { value: 5, short: "Sex", long: "sexta" },
  { value: 6, short: "Sáb", long: "sábado" },
  { value: 0, short: "Dom", long: "domingo" },
] as const;

const legacyWeekdays = new Map(weekdayOptions.map((day) => [`Toda ${day.long}`, day.value]));

export function routineSchedule(routine: SchedulableRoutine) {
  if (routine.scheduleType) {
    return {
      type: routine.scheduleType,
      weekdays: routine.weekdays ?? (routine.scheduleType === "weekly" ? [1] : []),
      dayOfMonth: clampMonthDay(routine.dayOfMonth ?? 1),
    };
  }
  if (routine.cadence === "Todos os dias") return { type: "daily" as const, weekdays: [], dayOfMonth: 1 };
  if (routine.cadence === "Dias úteis") return { type: "weekdays" as const, weekdays: [], dayOfMonth: 1 };
  const legacyWeekday = legacyWeekdays.get(routine.cadence);
  if (legacyWeekday !== undefined) return { type: "weekly" as const, weekdays: [legacyWeekday], dayOfMonth: 1 };
  const monthDay = routine.cadence.match(/^Dia (\d{1,2})/);
  if (monthDay) return { type: "monthly" as const, weekdays: [], dayOfMonth: clampMonthDay(Number(monthDay[1])) };
  return { type: "weekly" as const, weekdays: [1], dayOfMonth: 1 };
}

export function formatRoutineSchedule(routine: SchedulableRoutine) {
  const schedule = routineSchedule(routine);
  if (schedule.type === "daily") return "Todos os dias";
  if (schedule.type === "weekdays") return "Dias úteis";
  if (schedule.type === "monthly") return `Dia ${schedule.dayOfMonth} de cada mês`;
  const selected = weekdayOptions.filter((day) => schedule.weekdays.includes(day.value));
  if (selected.length === 1) return `Toda ${selected[0].long}`;
  return selected.map((day) => day.short).join(", ");
}

export function isRoutineDueOnDate(routine: SchedulableRoutine, date = new Date()) {
  const schedule = routineSchedule(routine);
  if (schedule.type === "daily") return true;
  if (schedule.type === "weekdays") return date.getDay() >= 1 && date.getDay() <= 5;
  if (schedule.type === "weekly") return schedule.weekdays.includes(date.getDay());
  return date.getDate() === schedule.dayOfMonth;
}

export function nextRoutineDate(routine: SchedulableRoutine, from = new Date()) {
  const candidate = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  for (let offset = 0; offset <= 370; offset += 1) {
    if (isRoutineDueOnDate(routine, candidate)) return candidate;
    candidate.setDate(candidate.getDate() + 1);
  }
  return null;
}

export function formatNextRoutineDate(routine: SchedulableRoutine) {
  const now = new Date();
  const next = nextRoutineDate(routine, now);
  if (!next) return "Sem próxima data";
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const difference = Math.round((next.getTime() - today.getTime()) / 86_400_000);
  if (difference === 0) return "Hoje";
  if (difference === 1) return "Amanhã";
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "short" }).format(next);
}

function clampMonthDay(value: number) {
  return Math.min(31, Math.max(1, Math.round(value) || 1));
}
