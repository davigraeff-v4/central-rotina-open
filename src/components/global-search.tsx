"use client";

import type { CalendarResponse, EkyteTasksResponse, GmailResponse } from "@/lib/google-data";
import { fetchJson, gmailHeader } from "@/lib/google-data";
import type { EkyteTask } from "@/lib/integrations/ekyte";
import { initialTasks } from "@/lib/mock-data";
import { initialRoutines } from "@/lib/routines";
import type { Routine } from "@/lib/types";
import { useBackendState } from "@/lib/use-backend-state";
import { useTasks } from "@/lib/use-tasks";
import { BarChart3, CalendarDays, CheckSquare2, Inbox, Repeat2, Search, Settings2, Sparkles, UsersRound, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";

interface SearchResult {
  id: string;
  label: string;
  description: string;
  href: string;
  section: string;
  icon: LucideIcon;
  external?: boolean;
}

const navigationResults: SearchResult[] = [
  { id: "nav-tasks", label: "Minhas tarefas", description: "Planejamento diário, semanal e mensal", href: "/tarefas", section: "Navegação", icon: CheckSquare2 },
  { id: "nav-agenda", label: "Agenda", description: "Compromissos e reuniões do Google", href: "/agenda", section: "Navegação", icon: CalendarDays },
  { id: "nav-inbox", label: "Caixa de entrada", description: "E-mails operacionais não lidos", href: "/entrada", section: "Navegação", icon: Inbox },
  { id: "nav-routines", label: "Rotinas", description: "Atividades recorrentes", href: "/rotinas", section: "Navegação", icon: Repeat2 },
  { id: "nav-ekyte", label: "Ekyte", description: "Tarefas operacionais ativas", href: "/ekyte", section: "Navegação", icon: Sparkles },
  { id: "nav-coordination", label: "Coordenação", description: "Carga, atrasos e acompanhamentos", href: "/coordenacao", section: "Navegação", icon: UsersRound },
  { id: "nav-reports", label: "Relatórios", description: "Indicadores do fluxo conectado", href: "/relatorios", section: "Navegação", icon: BarChart3 },
  { id: "nav-settings", label: "Configurações", description: "Conexões e integrações", href: "/configuracoes", section: "Navegação", icon: Settings2 },
];

function normalized(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { tasks } = useTasks(initialTasks);
  const [routines] = useBackendState<Routine[]>("routines", initialRoutines, "central-rotina-routines-v1");
  const { data: calendarData } = useSWR<CalendarResponse>("/api/google/calendar", fetchJson, { revalidateOnFocus: false });
  const { data: gmailData } = useSWR<GmailResponse>("/api/google/gmail", fetchJson, { revalidateOnFocus: false });
  const { data: ekyteData } = useSWR<EkyteTasksResponse<EkyteTask>>("/api/ekyte/tasks", fetchJson, { revalidateOnFocus: false });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase("pt-BR") === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = useMemo(() => {
    const value = normalized(query.trim());
    if (!value) return navigationResults.slice(0, 6);
    const candidates: SearchResult[] = [...navigationResults];

    tasks.forEach((task) => candidates.push({
      id: `task:${task.id}`,
      label: task.title,
      description: [task.client, task.completed ? "Concluída" : "Tarefa", task.scheduledDate].filter(Boolean).join(" · "),
      href: "/tarefas",
      section: "Tarefas",
      icon: CheckSquare2,
    }));
    routines.forEach((routine) => candidates.push({
      id: `routine:${routine.id}`,
      label: routine.title,
      description: `${routine.category} · ${routine.cadence}`,
      href: "/rotinas",
      section: "Rotinas",
      icon: Repeat2,
    }));
    (calendarData?.items ?? []).forEach((event) => candidates.push({
      id: `event:${event.id}`,
      label: event.summary ?? "Evento sem título",
      description: event.start.dateTime ? new Date(event.start.dateTime).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Dia inteiro",
      href: "/agenda",
      section: "Agenda",
      icon: CalendarDays,
    }));
    (gmailData?.messages ?? []).forEach((message) => candidates.push({
      id: `gmail:${message.id}`,
      label: gmailHeader(message, "Subject") || "E-mail sem assunto",
      description: gmailHeader(message, "From") || message.snippet || "Gmail",
      href: `https://mail.google.com/mail/u/0/#all/${message.id}`,
      section: "Gmail",
      icon: Inbox,
      external: true,
    }));
    (ekyteData?.tasks ?? []).forEach((task) => candidates.push({
      id: `ekyte:${task.id}`,
      label: task.title,
      description: [task.workspace?.name, task.executor?.userName].filter(Boolean).join(" · ") || "Ekyte",
      href: `https://app.ekyte.com/#/tasks/list/${task.id}/edit`,
      section: "Ekyte",
      icon: Sparkles,
      external: true,
    }));

    return candidates.filter((item) => normalized(`${item.label} ${item.description} ${item.section}`).includes(value)).slice(0, 24);
  }, [calendarData?.items, ekyteData?.tasks, gmailData?.messages, query, routines, tasks]);

  const close = () => { setOpen(false); setQuery(""); };

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-xl border border-transparent px-2.5 py-2 text-muted transition hover:bg-background hover:text-foreground sm:min-w-40" aria-label="Abrir busca global">
        <Search size={16} /><span className="hidden flex-1 text-left text-xs sm:inline">Buscar</span><kbd className="hidden rounded-md border border-line bg-background px-1.5 py-0.5 text-[9px] font-medium text-muted sm:inline">⌘K</kbd>
      </button>
      {open ? <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[10vh] sm:pt-[14vh]" role="dialog" aria-modal="true" aria-label="Busca global">
        <button className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={close} aria-label="Fechar busca" />
        <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
          <div className="flex items-center gap-3 border-b border-line px-4"><Search size={18} className="shrink-0 text-muted" /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar tarefas, clientes, reuniões, e-mails..." className="h-14 min-w-0 flex-1 bg-transparent text-sm outline-none" /><button onClick={close} className="rounded-lg p-2 text-muted hover:bg-background" aria-label="Fechar busca"><X size={17} /></button></div>
          <div className="max-h-[58vh] overflow-y-auto p-2">{results.length ? results.map((result) => { const Icon = result.icon; const content = <><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-background text-muted"><Icon size={16} /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{result.label}</span><span className="mt-0.5 block truncate text-[10px] text-muted">{result.description}</span></span><span className="text-[9px] font-semibold uppercase tracking-wide text-muted">{result.section}</span></>; return result.external ? <a key={result.id} href={result.href} target="_blank" rel="noreferrer" onClick={close} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-background">{content}</a> : <Link key={result.id} href={result.href} onClick={close} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-background">{content}</Link>; }) : <div className="px-5 py-12 text-center"><Search className="mx-auto text-muted" size={24} /><p className="mt-3 text-sm font-semibold">Nenhum resultado</p><p className="mt-1 text-xs text-muted">Tente buscar por tarefa, cliente, pessoa ou reunião.</p></div>}</div>
          <div className="border-t border-line px-4 py-2.5 text-[10px] text-muted">Pesquise nas fontes conectadas ou use ⌘K para abrir de qualquer tela.</div>
        </div>
      </div> : null}
    </>
  );
}
