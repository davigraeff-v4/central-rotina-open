"use client";

import { AppShell } from "@/components/app-shell";
import type { EkyteTask } from "@/lib/integrations/ekyte";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Flame,
  Clock3,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";

interface TasksResponse {
  tasks?: EkyteTask[];
  syncedAt?: string;
  error?: string;
}

const emptyTasks: EkyteTask[] = [];

async function fetchTasks(url: string): Promise<TasksResponse> {
  const response = await fetch(url, { cache: "no-store" });
  const data = (await response.json()) as TasksResponse;
  if (!response.ok) throw new Error(data.error ?? "Não foi possível consultar o Ekyte.");
  return data;
}

function formatDate(value?: string) {
  if (!value) return "Sem prazo";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(value));
}

function isLate(task: EkyteTask) {
  const dueDate = task.currentDueDate ?? task.phaseDueDate;
  return Boolean(dueDate && new Date(dueDate) < new Date());
}

export function EkyteWorkspace() {
  const [search, setSearch] = useState("");
  const { data, error, isLoading, isValidating, mutate } = useSWR<TasksResponse>("/api/ekyte/tasks", fetchTasks, { revalidateOnFocus: false });
  const tasks = data?.tasks ?? emptyTasks;

  const visibleTasks = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return tasks;
    return tasks.filter((task) =>
      [task.title, task.workspace?.name, task.executor?.userName, task.ctcTaskProject?.name]
        .filter(Boolean)
        .some((value) => value?.toLocaleLowerCase("pt-BR").includes(term)),
    );
  }, [search, tasks]);

  const stats = useMemo(() => ({
    open: tasks.filter((task) => task.situation === 10).length,
    priority: tasks.filter((task) => (task.priorityGroup ?? 0) >= 75 || (task.priority ?? 0) >= 300).length,
    late: tasks.filter(isLate).length,
    workspaces: new Set(tasks.map((task) => task.workspaceId).filter(Boolean)).size,
  }), [tasks]);

  return (
    <AppShell>
      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-7 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <span className="size-2 rounded-full bg-emerald-500" /> Dados reais via MCP
            </div>
            <h1 className="mt-2 text-[30px] font-semibold tracking-[-.04em]">Visão Ekyte</h1>
            <p className="mt-1 text-sm text-muted">Tarefas em que você participa, executa ou foi mencionado.</p>
          </div>
          <button onClick={() => void mutate()} disabled={isValidating} className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-background disabled:opacity-60">
            <RefreshCw size={14} className={isValidating ? "animate-spin" : ""} /> Atualizar agora
          </button>
        </div>

        {error ? (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
            <AlertCircle className="mt-0.5 shrink-0" size={18} />
            <div><p className="text-sm font-semibold">Não foi possível sincronizar</p><p className="mt-1 text-xs text-rose-800/70">{error instanceof Error ? error.message : "Falha ao consultar o Ekyte."}</p></div>
          </div>
        ) : null}

        <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Tarefas ativas" value={stats.open} icon={CheckCircle2} tone="violet" />
          <Metric label="Alta prioridade" value={stats.priority} icon={Flame} tone="amber" />
          <Metric label="Com prazo vencido" value={stats.late} icon={Clock3} tone="rose" />
          <Metric label="Clientes / espaços" value={stats.workspaces} icon={Sparkles} tone="emerald" />
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="text-sm font-semibold">Seu fluxo no Ekyte</h2><p className="mt-1 text-[11px] text-muted">{data?.syncedAt ? `Atualizado às ${new Date(data.syncedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "Conectando ao Ekyte"}</p></div>
            <label className="flex w-full items-center gap-2 rounded-xl border border-line bg-background px-3 py-2 sm:w-72">
              <Search size={14} className="text-muted" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar tarefa ou cliente" className="min-w-0 flex-1 bg-transparent text-xs outline-none" />
            </label>
          </div>

          {isLoading ? <LoadingRows /> : visibleTasks.length ? (
            <div className="divide-y divide-line">
              {visibleTasks.map((task) => <TaskItem key={task.id} task={task} />)}
            </div>
          ) : (
            <div className="px-6 py-16 text-center"><p className="text-sm font-semibold">Nenhuma tarefa encontrada</p><p className="mt-1 text-xs text-muted">Ajuste a busca ou atualize a sincronização.</p></div>
          )}
        </section>
      </main>
    </AppShell>
  );
}

function Metric({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof Sparkles; tone: "violet" | "amber" | "rose" | "emerald" }) {
  const colors = { violet: "bg-accent-soft text-accent", amber: "bg-amber-50 text-amber-700", rose: "bg-rose-50 text-rose-700", emerald: "bg-emerald-50 text-emerald-700" };
  return <div className="rounded-2xl border border-line bg-white p-4"><div className={`grid size-9 place-items-center rounded-xl ${colors[tone]}`}><Icon size={17} /></div><p className="mt-4 text-2xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-[11px] text-muted">{label}</p></div>;
}

function TaskItem({ task }: { task: EkyteTask }) {
  const late = isLate(task);
  return (
    <div className="group flex items-start gap-4 px-4 py-4 transition hover:bg-background/70 sm:px-5">
      <div className={`mt-1 size-2 shrink-0 rounded-full ${late ? "bg-rose-500" : "bg-emerald-500"}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-5">{task.title}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
          <span>{task.workspace?.name ?? "Workspace não informado"}</span>
          {task.phase?.name ? <span>Etapa: {task.phase.name}</span> : null}
          {task.executor?.userName ? <span>Executor: {task.executor.userName}</span> : null}
        </div>
      </div>
      <div className="shrink-0 text-right"><p className={`font-mono text-[10px] ${late ? "font-semibold text-rose-600" : "text-muted"}`}>{formatDate(task.currentDueDate ?? task.phaseDueDate)}</p><a href={`https://app.ekyte.com/#/tasks/list/${task.id}/edit`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-accent opacity-0 transition group-hover:opacity-100">Abrir <ArrowUpRight size={11} /></a></div>
    </div>
  );
}

function LoadingRows() {
  return <div className="divide-y divide-line">{Array.from({ length: 6 }).map((_, index) => <div key={index} className="flex gap-4 px-5 py-5"><div className="size-2 animate-pulse rounded-full bg-line" /><div className="flex-1"><div className="h-3 w-2/3 animate-pulse rounded bg-line" /><div className="mt-3 h-2 w-1/3 animate-pulse rounded bg-line" /></div></div>)}</div>;
}
