"use client";

import type { CalendarResponse, EkyteTasksResponse, GmailResponse } from "@/lib/google-data";
import { calendarAttendanceStatus, fetchJson } from "@/lib/google-data";
import type { EkyteTask } from "@/lib/integrations/ekyte";
import { initialTasks } from "@/lib/mock-data";
import { taskDate, todayIso } from "@/lib/task-dates";
import { useBackendState } from "@/lib/use-backend-state";
import { useTasks } from "@/lib/use-tasks";
import { AlertTriangle, Bell, CalendarClock, CheckCheck, Inbox, ListTodo, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  href: string;
  tone: "danger" | "warning" | "info" | "accent";
  icon: typeof Bell;
}

const toneStyles: Record<NotificationItem["tone"], string> = {
  danger: "bg-rose-50 text-rose-700",
  warning: "bg-amber-50 text-amber-700",
  info: "bg-sky-50 text-sky-700",
  accent: "bg-accent-soft text-accent",
};

function ekyteDueDate(task: EkyteTask) {
  return task.currentDueDate ?? task.phaseDueDate;
}

export function NotificationCenter() {
  const [open, setOpen] = useState(false);
  const { tasks, state: taskState } = useTasks(initialTasks);
  const [dismissed, setDismissed] = useBackendState<Record<string, string>>("notification-states", {});
  const { data: calendarData } = useSWR<CalendarResponse>("/api/google/calendar", fetchJson, { revalidateOnFocus: false });
  const { data: gmailData } = useSWR<GmailResponse>("/api/google/gmail", fetchJson, { revalidateOnFocus: false });
  const { data: ekyteData } = useSWR<EkyteTasksResponse<EkyteTask>>("/api/ekyte/tasks", fetchJson, { revalidateOnFocus: false });
  const today = todayIso();

  const notifications = useMemo(() => {
    if (taskState.isLoading) return [];
    const items: NotificationItem[] = [];
    const openTasks = tasks.filter((task) => !task.completed);
    const overdueTasks = openTasks.filter((task) => { const date = taskDate(task); return Boolean(date && date < today); });
    const priorityToday = openTasks.filter((task) => task.priority === "alta" && taskDate(task) === today);

    overdueTasks.slice(0, 5).forEach((task) => items.push({
      id: `task-overdue:${task.id}:${taskDate(task)}`,
      title: task.title,
      description: `Tarefa vencida${task.client ? ` · ${task.client}` : ""}`,
      href: "/tarefas",
      tone: "danger",
      icon: AlertTriangle,
    }));
    priorityToday.slice(0, 3).forEach((task) => items.push({
      id: `task-priority:${task.id}:${today}`,
      title: task.title,
      description: "Prioridade alta para hoje",
      href: "/tarefas",
      tone: "accent",
      icon: ListTodo,
    }));

    const awaiting = (calendarData?.items ?? []).filter((event) => calendarAttendanceStatus(event) === "needsAction");
    if (awaiting.length) items.push({
      id: `calendar-awaiting:${awaiting.map((event) => event.id).sort().join(",")}`,
      title: `${awaiting.length} ${awaiting.length === 1 ? "convite aguarda" : "convites aguardam"} resposta`,
      description: "Confirme sua participação no Google Agenda",
      href: "/agenda",
      tone: "warning",
      icon: CalendarClock,
    });

    const messages = gmailData?.messages ?? [];
    if (messages.length) items.push({
      id: `gmail-unread:${messages.map((message) => message.id).sort().join(",")}`,
      title: `${messages.length} ${messages.length === 1 ? "e-mail não lido" : "e-mails não lidos"}`,
      description: "Mensagens recebidas hoje e ontem",
      href: "/entrada",
      tone: "info",
      icon: Inbox,
    });

    const overdueEkyte = (ekyteData?.tasks ?? []).filter((task) => {
      const due = ekyteDueDate(task);
      return Boolean(due && due.slice(0, 10) < today);
    });
    if (overdueEkyte.length) items.push({
      id: `ekyte-overdue:${overdueEkyte.map((task) => task.id).sort().join(",")}`,
      title: `${overdueEkyte.length} ${overdueEkyte.length === 1 ? "tarefa atrasada" : "tarefas atrasadas"} no Ekyte`,
      description: "Revise os prazos do fluxo de coordenação",
      href: "/coordenacao",
      tone: "danger",
      icon: AlertTriangle,
    });

    return items.filter((item) => !dismissed[item.id]);
  }, [calendarData?.items, dismissed, ekyteData?.tasks, gmailData?.messages, taskState.isLoading, tasks, today]);

  const dismiss = (id: string) => setDismissed((current) => ({ ...current, [id]: new Date().toISOString() }));
  const dismissAll = () => setDismissed((current) => Object.fromEntries([
    ...Object.entries(current),
    ...notifications.map((item) => [item.id, new Date().toISOString()]),
  ]));

  return (
    <div className="relative">
      <button onClick={() => setOpen((current) => !current)} className="relative rounded-xl border border-transparent p-2.5 text-muted transition hover:bg-background hover:text-foreground" aria-label={`Notificações${notifications.length ? `, ${notifications.length} pendentes` : ""}`} aria-expanded={open}>
        <Bell size={17} />
        {notifications.length ? <span className="absolute right-1.5 top-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold leading-4 text-white ring-2 ring-white">{Math.min(notifications.length, 9)}</span> : null}
      </button>
      {open ? <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div><p className="text-sm font-semibold">Notificações</p><p className="mt-0.5 text-[10px] text-muted">O que precisa da sua atenção</p></div><div className="flex items-center gap-1">{notifications.length ? <button onClick={dismissAll} className="rounded-lg p-2 text-muted hover:bg-background hover:text-accent" aria-label="Dispensar todas" title="Dispensar todas"><CheckCheck size={15} /></button> : null}<button onClick={() => setOpen(false)} className="rounded-lg p-2 text-muted hover:bg-background" aria-label="Fechar notificações"><X size={16} /></button></div></div>
        <div className="max-h-[460px] overflow-y-auto">{notifications.length ? notifications.map((item) => { const Icon = item.icon; return <div key={item.id} className="flex gap-3 border-b border-line p-3.5 last:border-0"><Link href={item.href} onClick={() => setOpen(false)} className="flex min-w-0 flex-1 gap-3 rounded-xl p-1 hover:bg-background"><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${toneStyles[item.tone]}`}><Icon size={16} /></span><span className="min-w-0"><span className="block truncate text-xs font-semibold">{item.title}</span><span className="mt-1 block text-[10px] leading-4 text-muted">{item.description}</span></span></Link><button onClick={() => dismiss(item.id)} className="h-fit rounded-lg p-1.5 text-muted hover:bg-background hover:text-foreground" aria-label={`Dispensar ${item.title}`}><X size={14} /></button></div>; }) : <div className="px-6 py-12 text-center"><CheckCheck className="mx-auto text-emerald-600" size={24} /><p className="mt-3 text-sm font-semibold">Tudo acompanhado</p><p className="mt-1 text-xs text-muted">Nenhum alerta pendente agora.</p></div>}</div>
      </div> : null}
    </div>
  );
}
