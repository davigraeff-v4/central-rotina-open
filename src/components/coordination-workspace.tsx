"use client";

import { AppShell } from "@/components/app-shell";
import type { EkyteTasksResponse } from "@/lib/google-data";
import { fetchJson } from "@/lib/google-data";
import type { EkyteTask } from "@/lib/integrations/ekyte";
import { useBackendState } from "@/lib/use-backend-state";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Clock3, Search, UserRound, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";

type FollowUpStatus = "acompanhar" | "cobrado" | "validado";

function taskDue(task: EkyteTask) { return task.currentDueDate ?? task.phaseDueDate; }
function isOverdue(task: EkyteTask) { const due = taskDue(task); return Boolean(due && new Date(due) < new Date(new Date().setHours(0, 0, 0, 0))); }

export function CoordinationWorkspace() {
  const { data, error, isLoading } = useSWR<EkyteTasksResponse<EkyteTask>>("/api/ekyte/tasks", fetchJson, { revalidateOnFocus: false });
  const [followUps, setFollowUps] = useBackendState<Record<string, FollowUpStatus>>("coordination-followups", {}, "central-rotina-coordination-v1");
  const [selectedPerson, setSelectedPerson] = useState("all");
  const [search, setSearch] = useState("");
  const tasks = useMemo(() => data?.tasks ?? [], [data?.tasks]);
  const people = useMemo(() => {
    const grouped = new Map<string, { id: string; name: string; tasks: EkyteTask[] }>();
    tasks.forEach((task) => {
      const id = task.executor?.id ?? "unassigned";
      const name = task.executor?.userName ?? "Sem executor";
      const current = grouped.get(id) ?? { id, name, tasks: [] };
      current.tasks.push(task); grouped.set(id, current);
    });
    return [...grouped.values()].sort((left, right) => right.tasks.filter(isOverdue).length - left.tasks.filter(isOverdue).length || right.tasks.length - left.tasks.length);
  }, [tasks]);
  const visibleTasks = useMemo(() => tasks.filter((task) => (selectedPerson === "all" || (task.executor?.id ?? "unassigned") === selectedPerson) && `${task.title} ${task.workspace?.name ?? ""} ${task.executor?.userName ?? ""}`.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR"))).sort((left, right) => Number(isOverdue(right)) - Number(isOverdue(left)) || (taskDue(left) ?? "9999").localeCompare(taskDue(right) ?? "9999")), [search, selectedPerson, tasks]);
  const overdue = tasks.filter(isOverdue).length;
  const noExecutor = tasks.filter((task) => !task.executor?.id).length;
  const validated = Object.entries(followUps).filter(([id, status]) => status === "validado" && tasks.some((task) => String(task.id) === id)).length;

  return <AppShell><main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-7 lg:px-8"><div className="mb-7"><div className="flex items-center gap-2 text-xs font-medium text-emerald-700"><span className="size-2 rounded-full bg-emerald-500" />Dados ativos do Ekyte</div><h1 className="mt-2 text-[30px] font-semibold tracking-[-.04em]">Coordenação</h1><p className="mt-1 text-sm text-muted">Acompanhe carga, atrasos, cobranças e validações por pessoa.</p></div><div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"><Info label="Pessoas no fluxo" value={people.length} icon={UsersRound} tone="violet" /><Info label="Tarefas ativas" value={tasks.length} icon={Clock3} tone="blue" /><Info label="Atrasadas" value={overdue} icon={AlertTriangle} tone="rose" /><Info label="Validadas na Central" value={validated} icon={CheckCircle2} tone="green" /></div>{noExecutor ? <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">{noExecutor} tarefas ativas estão sem executor definido.</div> : null}{error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{error instanceof Error ? error.message : "Falha ao consultar o Ekyte."}</div> : <div className="grid gap-5 lg:grid-cols-[300px_1fr]"><aside className="overflow-hidden rounded-2xl border border-line bg-white"><button onClick={() => setSelectedPerson("all")} className={`flex w-full items-center justify-between border-b border-line p-4 text-left ${selectedPerson === "all" ? "bg-accent-soft" : "hover:bg-background"}`}><span className="text-xs font-semibold">Visão geral</span><span className="text-[10px] text-muted">{tasks.length}</span></button>{people.map((person) => <button key={person.id} onClick={() => setSelectedPerson(person.id)} className={`flex w-full items-center gap-3 border-b border-line p-4 text-left last:border-0 ${selectedPerson === person.id ? "bg-accent-soft" : "hover:bg-background"}`}><div className="grid size-9 shrink-0 place-items-center rounded-full bg-background text-muted"><UserRound size={16} /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{person.name}</p><p className="mt-1 text-[9px] text-muted">{person.tasks.length} ativas · {person.tasks.filter(isOverdue).length} atrasadas</p></div></button>)}</aside><section className="overflow-hidden rounded-2xl border border-line bg-white"><div className="border-b border-line p-4"><label className="flex items-center gap-2 rounded-xl border border-line bg-background px-3"><Search size={14} className="text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar tarefa, cliente ou pessoa" className="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none" /></label></div>{isLoading ? <Loading /> : visibleTasks.length ? visibleTasks.map((task) => <CoordinationTask key={task.id} task={task} status={followUps[String(task.id)] ?? "acompanhar"} onStatus={(status) => setFollowUps((current) => ({ ...current, [task.id]: status }))} />) : <div className="py-16 text-center"><p className="text-sm font-semibold">Nenhuma tarefa neste filtro</p></div>}</section></div>}</main></AppShell>;
}

function CoordinationTask({ task, status, onStatus }: { task: EkyteTask; status: FollowUpStatus; onStatus: (status: FollowUpStatus) => void }) {
  const overdue = isOverdue(task); const due = taskDue(task);
  return <article className="flex flex-col gap-4 border-b border-line p-5 last:border-0 sm:flex-row sm:items-center"><div className={`size-2 shrink-0 rounded-full ${overdue ? "bg-rose-500" : "bg-emerald-500"}`} /><div className="min-w-0 flex-1"><p className="text-sm font-medium">{task.title}</p><div className="mt-2 flex flex-wrap gap-3 text-[10px] text-muted"><span>{task.workspace?.name ?? "Sem cliente"}</span><span>{task.executor?.userName ?? "Sem executor"}</span>{task.phase?.name ? <span>Etapa: {task.phase.name}</span> : null}<span className={overdue ? "font-semibold text-rose-600" : ""}>{due ? new Date(due).toLocaleDateString("pt-BR") : "Sem prazo"}</span></div></div><select value={status} onChange={(event) => onStatus(event.target.value as FollowUpStatus)} className={`h-9 rounded-xl border px-3 text-[10px] font-semibold outline-none ${status === "validado" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : status === "cobrado" ? "border-amber-200 bg-amber-50 text-amber-700" : "border-line bg-background text-muted"}`}><option value="acompanhar">Acompanhar</option><option value="cobrado">Cobrado</option><option value="validado">Validado</option></select><a href={`https://app.ekyte.com/#/tasks/list/${task.id}/edit`} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-muted hover:bg-background hover:text-accent" aria-label="Abrir no Ekyte"><ArrowUpRight size={15} /></a></article>;
}

function Info({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof UsersRound; tone: "violet" | "blue" | "rose" | "green" }) { const colors = { violet: "bg-accent-soft text-accent", blue: "bg-sky-50 text-sky-700", rose: "bg-rose-50 text-rose-700", green: "bg-emerald-50 text-emerald-700" }; return <div className="rounded-2xl border border-line bg-white p-4"><div className={`grid size-8 place-items-center rounded-lg ${colors[tone]}`}><Icon size={15} /></div><p className="mt-3 text-2xl font-semibold">{value}</p><p className="mt-1 text-[10px] text-muted">{label}</p></div>; }
function Loading() { return <div>{Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-24 animate-pulse border-b border-line bg-background/50" />)}</div>; }
