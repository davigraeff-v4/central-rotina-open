export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  status?: string;
  htmlLink?: string;
  location?: string;
  hangoutLink?: string;
  start: { date?: string; dateTime?: string; timeZone?: string };
  end: { date?: string; dateTime?: string; timeZone?: string };
  attendees?: Array<{ email?: string; displayName?: string; responseStatus?: string; self?: boolean }>;
  organizer?: { email?: string; displayName?: string; self?: boolean };
  creator?: { email?: string; displayName?: string; self?: boolean };
  conferenceData?: { entryPoints?: Array<{ entryPointType?: string; uri?: string; label?: string }> };
}

export interface CalendarResponse {
  items?: GoogleCalendarEvent[];
  error?: { message?: string } | string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  internalDate?: string;
  labelIds?: string[];
  payload?: { headers?: Array<{ name: string; value: string }> };
}

export interface GmailResponse {
  messages?: GmailMessage[];
  resultSizeEstimate?: number;
  error?: { message?: string } | string;
}

export interface EkyteTasksResponse<T> {
  tasks?: T[];
  syncedAt?: string;
  error?: string;
}

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json() as T & { error?: string | { message?: string } };
  if (!response.ok) {
    const error = data.error;
    throw new Error(typeof error === "string" ? error : error?.message ?? "Não foi possível carregar os dados.");
  }
  return data;
}

export function calendarEventDate(event: GoogleCalendarEvent) {
  return event.start.date ?? event.start.dateTime?.slice(0, 10) ?? "";
}

export function formatEventTime(value?: string) {
  if (!value) return "Dia inteiro";
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TASK_TIME_ZONE }).format(new Date(value));
}

export function eventDurationMinutes(event: GoogleCalendarEvent) {
  if (!event.start.dateTime || !event.end.dateTime) return 0;
  return Math.max(0, Math.round((new Date(event.end.dateTime).getTime() - new Date(event.start.dateTime).getTime()) / 60_000));
}

export type CalendarAttendanceStatus = "accepted" | "tentative" | "declined" | "needsAction";

export function calendarAttendanceStatus(event: GoogleCalendarEvent): CalendarAttendanceStatus {
  const response = event.attendees?.find((attendee) => attendee.self)?.responseStatus;
  if (response === "accepted" || response === "tentative" || response === "declined") return response;
  if (event.organizer?.self) return "accepted";
  return "needsAction";
}

export function calendarAttendanceLabel(event: GoogleCalendarEvent) {
  const labels: Record<CalendarAttendanceStatus, string> = {
    accepted: "Confirmada",
    tentative: "Talvez",
    declined: "Recusada",
    needsAction: "Aguardando resposta",
  };
  return labels[calendarAttendanceStatus(event)];
}

export function calendarCountsAsBusy(event: GoogleCalendarEvent) {
  const status = calendarAttendanceStatus(event);
  return status === "accepted" || status === "tentative";
}

export function mergedEventDurationMinutes(events: GoogleCalendarEvent[]) {
  const intervals = events
    .filter((event) => event.start.dateTime && event.end.dateTime && calendarCountsAsBusy(event))
    .map((event) => [new Date(event.start.dateTime!).getTime(), new Date(event.end.dateTime!).getTime()] as const)
    .filter(([start, end]) => Number.isFinite(start) && Number.isFinite(end) && end > start)
    .sort((left, right) => left[0] - right[0]);
  if (!intervals.length) return 0;

  let total = 0;
  let [currentStart, currentEnd] = intervals[0];
  for (const [start, end] of intervals.slice(1)) {
    if (start <= currentEnd) {
      currentEnd = Math.max(currentEnd, end);
      continue;
    }
    total += currentEnd - currentStart;
    currentStart = start;
    currentEnd = end;
  }
  total += currentEnd - currentStart;
  return Math.round(total / 60_000);
}

export function isCalendarMeeting(event: GoogleCalendarEvent) {
  return event.status !== "cancelled"
    && Boolean(event.start.dateTime)
    && Boolean(event.hangoutLink || event.conferenceData?.entryPoints?.length || event.attendees?.length);
}

export function gmailHeader(message: GmailMessage, name: string) {
  return message.payload?.headers?.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value ?? "";
}

export function startOfWorkWeek(date: Date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  const day = result.getDay();
  result.setDate(result.getDate() - (day === 0 ? 6 : day - 1));
  return result;
}

export function isoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}
import { TASK_TIME_ZONE } from "@/lib/task-dates";
