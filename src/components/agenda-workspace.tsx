"use client";

import { AppShell } from "@/components/app-shell";
import { TaskModal } from "@/components/task-modal";
import type { CalendarResponse, GoogleCalendarEvent } from "@/lib/google-data";
import { addDays, calendarAttendanceLabel, calendarAttendanceStatus, calendarCountsAsBusy, calendarEventDate, fetchJson, formatEventTime, isCalendarMeeting, isoDate, mergedEventDurationMinutes, startOfWorkWeek } from "@/lib/google-data";
import { initialTasks } from "@/lib/mock-data";
import type { Task } from "@/lib/types";
import { useTasks } from "@/lib/use-tasks";
import { AlertCircle, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, Video } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";

const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex"];

export function AgendaWorkspace() {
  const today = useMemo(() => new Date(), []);
  const [weekStart, setWeekStart] = useState(() => startOfWorkWeek(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => isoDate(new Date()));
  const [modalOpen, setModalOpen] = useState(false);
  const { saveTask } = useTasks(initialTasks);
  const rangeStart = weekStart.toISOString();
  const rangeEnd = addDays(weekStart, 5).toISOString();
  const endpoint = `/api/google/calendar?start=${encodeURIComponent(rangeStart)}&end=${encodeURIComponent(rangeEnd)}`;
  const { data, error, isLoading } = useSWR<CalendarResponse>(endpoint, fetchJson, { revalidateOnFocus: false });
  const events = useMemo(() => (data?.items ?? []).filter(isCalendarMeeting), [data]);

  const days = useMemo(() => weekdays.map((label, index) => {
    const date = addDays(weekStart, index);
    const key = isoDate(date);
    return { label, date, key, count: events.filter((event) => calendarEventDate(event) === key && calendarCountsAsBusy(event)).length };
  }), [events, weekStart]);

  const selectedEvents = useMemo(() => events
    .filter((event) => calendarEventDate(event) === selectedDate)
    .sort((left, right) => (left.start.dateTime ?? left.start.date ?? "").localeCompare(right.start.dateTime ?? right.start.date ?? "")), [events, selectedDate]);
  const timedEvents = selectedEvents.filter((event) => event.start.dateTime && event.end.dateTime && calendarCountsAsBusy(event));
  const busyMinutes = mergedEventDurationMinutes(timedEvents);
  const load = Math.min(100, Math.round((busyMinutes / 480) * 100));
  const freeMinutes = Math.max(0, 480 - busyMinutes);
  const conflict = findConflict(timedEvents);
  const selected = days.find((day) => day.key === selectedDate) ?? days[0];

  const moveWeek = (daysToMove: number) => {
    const next = addDays(weekStart, daysToMove);
    setWeekStart(next);
    setSelectedDate(isoDate(next));
  };
  const goToday = () => {
    const start = startOfWorkWeek(today);
    setWeekStart(start);
    setSelectedDate(isoDate(today));
  };

  return (
    <AppShell onNewTask={() => setModalOpen(true)}>
      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-7 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><div className="flex items-center gap-2 text-xs font-medium text-emerald-700"><span className="size-2 rounded-full bg-emerald-500" />Google Agenda conectado</div><h1 className="mt-2 text-[30px] font-semibold tracking-[-.04em]">Agenda</h1><p className="mt-1 text-sm text-muted">Suas reuniões e agendamentos com participantes, sem blocos pessoais.</p></div>
          <div className="flex items-center gap-2"><button onClick={() => moveWeek(-7)} className="rounded-xl border border-line bg-white p-2.5 text-muted hover:bg-background" aria-label="Semana anterior"><ChevronLeft size={16} /></button><button onClick={goToday} className="rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-medium hover:bg-background">Hoje</button><button onClick={() => moveWeek(7)} className="rounded-xl border border-line bg-white p-2.5 text-muted hover:bg-background" aria-label="Próxima semana"><ChevronRight size={16} /></button></div>
        </div>

        <section className="mb-5 grid grid-cols-5 overflow-hidden rounded-2xl border border-line bg-white">{days.map((day) => <button key={day.key} onClick={() => setSelectedDate(day.key)} className={`border-r border-line px-2 py-4 text-center last:border-r-0 ${selectedDate === day.key ? "bg-accent text-white" : "hover:bg-background"}`}><p className={`text-[10px] font-medium uppercase ${selectedDate === day.key ? "text-white/65" : "text-muted"}`}>{day.label}</p><p className="mt-1 text-xl font-semibold">{day.date.getDate()}</p><p className={`mt-1 text-[9px] ${selectedDate === day.key ? "text-white/60" : "text-muted"}`}>{day.count} {day.count === 1 ? "evento" : "eventos"}</p></button>)}</section>

        {error ? <div className="mb-5 flex gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900"><AlertCircle size={18} /><div><p className="text-sm font-semibold">Não foi possível carregar a Agenda</p><p className="mt-1 text-xs text-rose-800/70">{error instanceof Error ? error.message : "Tente novamente."}</p></div></div> : null}

        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <section className="rounded-2xl border border-line bg-white p-5">
            <div className="mb-6 flex items-center justify-between"><div><h2 className="text-[15px] font-semibold capitalize">{selected?.date.toLocaleDateString("pt-BR", { weekday: "long" })}</h2><p className="mt-1 text-[11px] text-muted">{selected?.date.toLocaleDateString("pt-BR", { day: "2-digit", month: "long" })} · {formatDuration(busyMinutes)} em reuniões</p></div><CalendarDays size={18} className="text-accent" /></div>
            {isLoading ? <LoadingEvents /> : selectedEvents.length ? <div className="space-y-3">{selectedEvents.map((event) => <EventCard key={event.id} event={event} />)}</div> : <div className="rounded-2xl border border-dashed border-line py-16 text-center"><p className="text-sm font-semibold">Sem reuniões</p><p className="mt-1 text-xs text-muted">Nenhuma reunião ou agendamento com participantes neste dia.</p></div>}
          </section>
          <aside className="space-y-4">
            <div className="rounded-2xl bg-[#1b1d24] p-5 text-white"><p className="text-[11px] text-white/45">Carga real de reuniões</p><p className="mt-2 text-3xl font-semibold tracking-tight">{load}%</p><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10"><div style={{ width: `${load}%` }} className="h-full rounded-full bg-accent" /></div><p className="mt-3 text-[11px] leading-4 text-white/45">{freeMinutes ? `${formatDuration(freeMinutes)} livres em uma jornada de 8h. Sobreposições são contadas uma única vez.` : "Sua jornada de 8h está ocupada por reuniões confirmadas."}</p></div>
            {conflict ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-semibold text-amber-950">Conflito detectado</p><p className="mt-1 text-[11px] leading-4 text-amber-800/70">“{conflict[0].summary ?? "Evento"}” e “{conflict[1].summary ?? "Evento"}” ocupam horários sobrepostos.</p></div> : <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-xs font-semibold text-emerald-950">Sem conflitos</p><p className="mt-1 text-[11px] leading-4 text-emerald-800/70">Os compromissos deste dia não estão sobrepostos.</p></div>}
          </aside>
        </div>
      </main>
      {modalOpen && <TaskModal task={null} onClose={() => setModalOpen(false)} onSave={(task: Task) => { saveTask(task); setModalOpen(false); }} onDelete={() => {}} />}
    </AppShell>
  );
}

function EventCard({ event }: { event: GoogleCalendarEvent }) {
  const allDay = !event.start.dateTime;
  const meetLink = event.hangoutLink ?? event.conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri;
  const attendance = calendarAttendanceStatus(event);
  const attendanceStyle = attendance === "accepted" ? "bg-emerald-50 text-emerald-700" : attendance === "tentative" ? "bg-amber-50 text-amber-700" : attendance === "declined" ? "bg-rose-50 text-rose-700" : "bg-sky-50 text-sky-700";
  return <article className={`flex gap-4 rounded-xl border border-line p-4 transition hover:border-accent/30 hover:shadow-sm ${attendance === "declined" ? "opacity-55" : ""}`}><div className="w-12 shrink-0 font-mono text-xs font-semibold">{formatEventTime(event.start.dateTime)}<p className="mt-1 text-[9px] font-normal text-muted">{allDay ? "" : formatEventTime(event.end.dateTime)}</p></div><div className={`w-1 rounded-full ${attendance === "declined" ? "bg-rose-300" : allDay ? "bg-amber-400" : meetLink ? "bg-accent" : "bg-emerald-400"}`} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-medium">{event.summary ?? "Sem título"}</p><span className={`rounded-md px-2 py-0.5 text-[9px] font-semibold ${attendanceStyle}`}>{calendarAttendanceLabel(event)}</span></div><div className="mt-2 flex flex-wrap gap-3 text-[10px] text-muted"><span className="flex items-center gap-1">{meetLink ? <Video size={11} /> : <Clock3 size={11} />}{allDay ? "Dia inteiro" : meetLink ? "Google Meet" : "Agendamento"}</span>{event.location ? <span className="flex items-center gap-1"><MapPin size={11} />{event.location}</span> : null}</div></div>{event.htmlLink ? <a href={event.htmlLink} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-muted hover:bg-background hover:text-accent" aria-label="Abrir no Google Agenda"><ArrowUpRight size={15} /></a> : null}</article>;
}

function findConflict(events: GoogleCalendarEvent[]) {
  const sorted = [...events].sort((left, right) => new Date(left.start.dateTime!).getTime() - new Date(right.start.dateTime!).getTime());
  for (let index = 1; index < sorted.length; index += 1) if (new Date(sorted[index].start.dateTime!).getTime() < new Date(sorted[index - 1].end.dateTime!).getTime()) return [sorted[index - 1], sorted[index]] as const;
  return null;
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (!hours) return `${remaining}min`;
  return remaining ? `${hours}h${String(remaining).padStart(2, "0")}` : `${hours}h`;
}

function LoadingEvents() { return <div className="space-y-3">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-24 animate-pulse rounded-xl bg-background" />)}</div>; }
