"use client";

import { AppShell } from "@/components/app-shell";
import { TaskModal } from "@/components/task-modal";
import { TaskRow } from "@/components/task-row";
import type { CalendarResponse, GmailResponse, GoogleCalendarEvent } from "@/lib/google-data";
import { addDays, calendarCountsAsBusy, fetchJson, formatEventTime, isCalendarMeeting, startOfWorkWeek } from "@/lib/google-data";
import type { EkyteTask } from "@/lib/integrations/ekyte";
import type { DashboardStat, Task, TaskKind } from "@/lib/types";
import { startOfWeek as taskWeekStart, taskDate, todayIso } from "@/lib/task-dates";
import { useTasks } from "@/lib/use-tasks";
import { CalendarDays, ChevronDown, CircleAlert, Clock3, Inbox, Plus, Sparkles, Video } from "lucide-react";
import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";

interface TodayDashboardProps { initialTasks: Task[]; }
interface TasksResponse { tasks?: EkyteTask[]; }
const filters: Array<{ label: string; value: "all" | TaskKind }> = [{ label: "Todas", value: "all" }, { label: "Fazer", value: "fazer" }, { label: "Cobrar", value: "cobrar" }, { label: "Validar", value: "validar" }, { label: "Reuniões", value: "reuniao" }, { label: "Rotinas", value: "rotina" }];
type PeriodFilter = "today" | "week";

export function TodayDashboard({ initialTasks }: TodayDashboardProps) {
  const { tasks, saveTask: persistTask, deleteTask: removeTask, toggleTask } = useTasks(initialTasks);
  const [filter, setFilter] = useState<"all" | TaskKind>("all");
  const [period, setPeriod] = useState<PeriodFilter>("week");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const today = useMemo(() => new Date(), []);
  const periodRange = useMemo(() => {
    const start = period === "today" ? new Date(today.getFullYear(), today.getMonth(), today.getDate()) : startOfWorkWeek(today);
    return { start, end: addDays(start, period === "today" ? 1 : 7) };
  }, [period, today]);
  const calendarEndpoint = `/api/google/calendar?start=${encodeURIComponent(periodRange.start.toISOString())}&end=${encodeURIComponent(periodRange.end.toISOString())}`;
  const { data: calendarData } = useSWR<CalendarResponse>(calendarEndpoint, fetchJson, { revalidateOnFocus: false });
  const { data: ekyteData } = useSWR<TasksResponse>("/api/ekyte/tasks", fetchJson, { revalidateOnFocus: false });
  const { data: gmailData } = useSWR<GmailResponse>("/api/google/gmail", fetchJson, { revalidateOnFocus: false });

  const periodTasks = useMemo(() => {
    const currentDate = todayIso();
    if (period === "today") return tasks.filter((task) => taskDate(task) === currentDate);
    const weekStart = taskWeekStart(currentDate);
    const weekEnd = new Date(`${weekStart}T12:00:00`);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const endDate = `${weekEnd.getFullYear()}-${String(weekEnd.getMonth() + 1).padStart(2, "0")}-${String(weekEnd.getDate()).padStart(2, "0")}`;
    return tasks.filter((task) => { const date = taskDate(task); return Boolean(date && date >= weekStart && date <= endDate); });
  }, [period, tasks]);
  const visibleTasks = useMemo(() => filter === "all" ? periodTasks : periodTasks.filter((task) => task.kind === filter), [filter, periodTasks]);
  const openCount = periodTasks.filter((task) => !task.completed).length;
  const priorityCount = periodTasks.filter((task) => !task.completed && task.priority === "alta").length;
  const periodEvents = (calendarData?.items ?? []).filter((event) => isCalendarMeeting(event) && calendarCountsAsBusy(event));
  const ekyteTasks = ekyteData?.tasks ?? [];
  const overdue = ekyteTasks.filter((task) => {
    const due = task.currentDueDate ?? task.phaseDueDate;
    return Boolean(due && new Date(due) < new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  }).length;
  const stats: DashboardStat[] = [
    { label: "Minhas tarefas abertas", value: openCount, detail: `${priorityCount} prioritárias`, tone: "violet" },
    { label: period === "today" ? "Reuniões hoje" : "Reuniões na semana", value: periodEvents.length, detail: "Google Agenda", tone: "amber" },
    { label: "Atrasadas no Ekyte", value: overdue, detail: `${ekyteTasks.length} ativas relacionadas`, tone: "rose" },
    { label: "E-mails não lidos", value: gmailData?.messages?.length ?? 0, detail: "Hoje e ontem", tone: "emerald" },
  ];
  const openNewTask = () => { setSelectedTask(null); setModalOpen(true); };
  const editTask = (task: Task) => { setSelectedTask(task); setModalOpen(true); };
  const saveTask = (task: Task) => { persistTask(task); setModalOpen(false); };
  const deleteTask = (id: string) => { removeTask(id); setModalOpen(false); };

  return (
    <AppShell onNewTask={openNewTask}>
        <main className="mx-auto max-w-[1380px] px-4 py-7 sm:px-7 lg:px-8 lg:py-9">
          <section className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><div className="mb-2 flex items-center gap-2 text-xs font-semibold text-accent"><Sparkles size={14} />Seu panorama {period === "today" ? "de hoje" : "da semana"}</div><h1 className="text-[29px] font-bold tracking-[-.035em] text-foreground sm:text-[34px]">O que precisa da sua atenção</h1><p className="mt-1.5 text-sm text-muted">Você tem {openCount} itens abertos e {priorityCount} prioridades neste período.</p></div>
            <label className="relative flex w-fit items-center rounded-xl border border-line bg-white text-xs font-medium text-foreground shadow-sm hover:bg-background"><CalendarDays size={15} className="pointer-events-none absolute left-3.5" /><select value={period} onChange={(event) => setPeriod(event.target.value as PeriodFilter)} aria-label="Período do painel" className="h-10 appearance-none rounded-xl bg-transparent pl-10 pr-9 outline-none"><option value="today">Hoje</option><option value="week">Esta semana</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3" /></label>
          </section>

          <section className="mb-7 grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((stat, index) => <StatCard key={stat.label} stat={stat} index={index} />)}</section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-card">
              <div className="border-b border-line px-4 pt-5 sm:px-5"><div className="flex items-center justify-between"><div><h2 className="text-[15px] font-semibold tracking-tight">Meu dia</h2><p className="mt-0.5 text-[11px] text-muted">Tarefas, rotinas e acompanhamentos</p></div><button onClick={openNewTask} className="rounded-lg p-2 text-accent hover:bg-accent-soft" aria-label="Nova tarefa"><Plus size={18} /></button></div><div className="mt-5 flex gap-5 overflow-x-auto">{filters.map((item) => <button key={item.value} onClick={() => setFilter(item.value)} className={`relative whitespace-nowrap pb-3 text-xs font-medium transition ${filter === item.value ? "text-[#252832]" : "text-muted hover:text-[#424650]"}`}>{item.label}{filter === item.value && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent" />}</button>)}</div></div>
              <div>{visibleTasks.map((task) => <TaskRow key={task.id} task={task} onToggle={toggleTask} onEdit={editTask} />)}{visibleTasks.length === 0 && <div className="px-5 py-14 text-center"><p className="text-sm font-medium">Tudo limpo por aqui</p><p className="mt-1 text-xs text-muted">Nenhuma tarefa nesse filtro.</p></div>}</div>
            </section>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-line bg-card p-5"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-[15px] font-semibold">Agenda</h2><p className="mt-0.5 text-[11px] text-muted">{periodEvents.length} reuniões {period === "today" ? "hoje" : "na semana"}</p></div><Link href="/agenda" className="text-[11px] font-medium text-accent">Ver agenda</Link></div><div className="space-y-1">{periodEvents.slice(0, 5).map((event) => <ScheduleRow key={event.id} event={event} />)}{periodEvents.length === 0 ? <p className="py-8 text-center text-xs text-muted">Nenhuma reunião neste período.</p> : null}</div></section>
              <section className="rounded-2xl border border-line bg-card p-5"><div className="flex items-start justify-between"><div className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent"><Inbox size={17} /></div><span className="rounded-full bg-accent-soft px-2.5 py-1 text-[10px] font-semibold text-accent">{gmailData?.messages?.length ?? 0} não lidos</span></div><h3 className="mt-5 text-[15px] font-semibold">Caixa de entrada operacional</h3><p className="mt-1.5 text-xs leading-5 text-muted">Revise e marque mensagens como lidas no Gmail sem sair da Central.</p><Link href="/entrada" className="mt-4 flex items-center gap-2 text-xs font-semibold text-accent">Revisar agora <span aria-hidden>→</span></Link></section>
              <section className="rounded-2xl border border-amber-200/70 bg-amber-50/70 p-4"><div className="flex gap-3"><CircleAlert size={18} className="mt-0.5 shrink-0 text-amber-600" /><div><p className="text-xs font-semibold text-amber-950">Atenção de coordenação</p><p className="mt-1 text-[11px] leading-4 text-amber-800/70">{overdue} tarefas ativas relacionadas a você estão com prazo vencido no Ekyte.</p><Link href="/coordenacao" className="mt-2 inline-block text-[11px] font-semibold text-amber-800">Ver detalhes</Link></div></div></section>
            </aside>
          </div>
        </main>
      {modalOpen && <TaskModal key={selectedTask?.id ?? "new-task"} task={selectedTask} onClose={() => setModalOpen(false)} onSave={saveTask} onDelete={deleteTask} />}
    </AppShell>
  );
}

const toneStyles: Record<DashboardStat["tone"], string> = { violet: "bg-violet-100 text-violet-700", amber: "bg-amber-100 text-amber-700", rose: "bg-rose-100 text-rose-700", emerald: "bg-emerald-100 text-emerald-700" };
function StatCard({ stat, index }: { stat: DashboardStat; index: number }) { const featured = index === 0; return <article style={{ animationDelay: `${index * 55}ms` }} className={`animate-enter rounded-2xl border bg-card p-4 sm:p-5 ${featured ? "border-accent/30" : "border-line"}`}><div className="flex items-start justify-between"><p className="text-[11px] font-medium text-muted">{stat.label}</p><span className={`size-2 rounded-full ${featured ? "bg-accent" : toneStyles[stat.tone].split(" ")[0]}`} /></div><p className={`mt-3 text-2xl font-bold tracking-[-.04em] ${featured ? "text-accent" : "text-foreground"}`}>{stat.value}</p><p className={`mt-1.5 w-fit rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${toneStyles[stat.tone]}`}>{stat.detail}</p></article>; }
function ScheduleRow({ event }: { event: GoogleCalendarEvent }) { const hasMeet = Boolean(event.hangoutLink ?? event.conferenceData?.entryPoints?.length); return <div className="group flex gap-3 rounded-xl px-1 py-2.5"><div className="w-11 shrink-0 pt-0.5 font-mono text-[11px] font-medium text-[#4d5260]">{formatEventTime(event.start.dateTime)}<p className="mt-0.5 text-[9px] font-normal text-[#adb0b8]">{event.start.dateTime ? formatEventTime(event.end.dateTime) : ""}</p></div><div className={`w-0.5 rounded-full ${hasMeet ? "bg-accent" : "bg-emerald-400"}`} /><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-[#30343e]">{event.summary ?? "Sem título"}</p><p className="mt-1 flex items-center gap-1 text-[10px] text-muted">{hasMeet ? <Video size={11} /> : <Clock3 size={11} />}{hasMeet ? "Google Meet" : "Agendamento"}</p></div></div>; }
