import type { Task } from "@/lib/types";

export const TASK_TIME_ZONE = "America/Sao_Paulo";

export function toIsoDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TASK_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function todayIso() {
  return toIsoDate(new Date());
}

export function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function addDays(value: string, amount: number) {
  const date = parseIsoDate(value);
  date.setDate(date.getDate() + amount);
  return localIsoDate(date);
}

export function localIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfWeek(value: string) {
  const date = parseIsoDate(value);
  const weekday = date.getDay();
  date.setDate(date.getDate() - (weekday === 0 ? 6 : weekday - 1));
  return localIsoDate(date);
}

export function startOfMonth(value: string) {
  const date = parseIsoDate(value);
  return localIsoDate(new Date(date.getFullYear(), date.getMonth(), 1, 12));
}

export function monthGrid(value: string) {
  const first = startOfMonth(value);
  const firstCell = startOfWeek(first);
  return Array.from({ length: 42 }, (_, index) => addDays(firstCell, index));
}

export function taskDate(task: Task, fallback = todayIso()) {
  if (task.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(task.scheduledDate)) return task.scheduledDate;
  const label = task.dueLabel?.trim().toLocaleLowerCase("pt-BR") ?? "";
  if (label.startsWith("amanhã") || label.startsWith("amanha")) return addDays(fallback, 1);
  if (label.startsWith("hoje")) return fallback;
  return task.scheduledDate;
}

export function timeFromLegacyLabel(task: Task) {
  if (task.scheduledTime) return task.scheduledTime;
  return task.dueLabel?.match(/\b([01]\d|2[0-3]):[0-5]\d\b/)?.[0];
}

export function normalizeTaskSchedule(task: Task, fallback = todayIso()): Task {
  const scheduledDate = taskDate(task, fallback);
  const scheduledTime = timeFromLegacyLabel(task);
  return {
    ...task,
    ...(scheduledDate ? { scheduledDate } : {}),
    ...(scheduledTime ? { scheduledTime } : {}),
  };
}

export function formatTaskSchedule(task: Task) {
  const date = taskDate(task);
  if (!date) return "Sem data";
  const today = todayIso();
  const tomorrow = addDays(today, 1);
  const prefix = date === today
    ? "Hoje"
    : date === tomorrow
      ? "Amanhã"
      : new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(parseIsoDate(date));
  const time = timeFromLegacyLabel(task);
  return time ? `${prefix}, ${time}` : prefix;
}

export function formatDateLong(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(parseIsoDate(value));
}

export function formatMonth(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(parseIsoDate(value));
}

export function formatWeekRange(start: string) {
  const end = addDays(start, 6);
  const startDate = parseIsoDate(start);
  const endDate = parseIsoDate(end);
  const sameMonth = startDate.getMonth() === endDate.getMonth();
  const first = new Intl.DateTimeFormat("pt-BR", sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" }).format(startDate);
  const last = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" }).format(endDate);
  return `${first} – ${last}`;
}
