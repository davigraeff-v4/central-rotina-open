"use client";

import { AppShell } from "@/components/app-shell";
import { initialTasks } from "@/lib/mock-data";
import { useBackendState } from "@/lib/use-backend-state";
import { useTasks } from "@/lib/use-tasks";
import { todayIso } from "@/lib/task-dates";
import { formatNextRoutineDate, formatRoutineSchedule, isRoutineDueOnDate, routineSchedule, type RoutineScheduleType, weekdayOptions } from "@/lib/routine-schedule";
import { routineTaskId } from "@/lib/routine-materialization";
import { initialRoutines } from "@/lib/routines";
import type { Routine } from "@/lib/types";
import { CalendarDays, Check, Clock3, MoreHorizontal, Play, Plus, Repeat2, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

export function RoutinesWorkspace() {
  const [routines, setRoutines, routinesState] = useBackendState<Routine[]>("routines", initialRoutines, "central-rotina-routines-v1");
  const [executed, setExecuted] = useBackendState<Record<string, string>>("routine-executions", {}, "central-rotina-routines-executed-v1");
  const [selected, setSelected] = useState<Routine | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const { addTask } = useTasks(initialTasks);
  const todayKey = todayIso();
  const executedToday = Object.values(executed).filter((date) => date === todayKey).length;
  const dueToday = routines.filter((routine) => routine.active && isRoutineDueOnDate(routine)).length;

  useEffect(() => {
    if (routinesState.isLoading || !routines.some((routine) => routine.id === "routine-6" && routine.cadence === "Dia 25 de cada mês" && !routine.scheduleType)) return;
    const timer = window.setTimeout(() => setRoutines((current) => current.map((routine) => routine.id === "routine-6" && routine.cadence === "Dia 25 de cada mês" && !routine.scheduleType ? { ...routine, cadence: "Dia 15 de cada mês", scheduleType: "monthly", dayOfMonth: 15 } : routine)), 0);
    return () => window.clearTimeout(timer);
  }, [routines, routinesState.isLoading, setRoutines]);

  const openNew = () => { setSelected(null); setModalOpen(true); };
  const runToday = (routine: Routine) => {
    if (executed[routine.id] === todayKey) return;
    addTask({ id: routineTaskId(routine.id, todayKey), title: routine.title, kind: "rotina", source: "rotina", priority: "media", scheduledDate: todayKey, scheduledTime: routine.time, notes: `Criada manualmente pela rotina ${routine.title}.`, completed: false });
    setExecuted((current) => ({ ...current, [routine.id]: todayKey }));
  };
  const saveRoutine = (routine: Routine) => {
    setRoutines((current) => current.some((item) => item.id === routine.id) ? current.map((item) => item.id === routine.id ? routine : item) : [routine, ...current]);
    setModalOpen(false);
  };
  const deleteRoutine = (id: string) => {
    setRoutines((current) => current.filter((routine) => routine.id !== id));
    setExecuted((current) => { const next = { ...current }; delete next[id]; return next; });
    setModalOpen(false);
  };

  return <AppShell><main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-7 lg:px-8"><div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-medium text-accent">O que não pode depender da memória</p><h1 className="mt-2 text-[30px] font-semibold tracking-[-.04em]">Rotinas</h1><p className="mt-1 text-sm text-muted">As atividades previstas são criadas automaticamente como tarefas no dia certo.</p></div><button onClick={openNew} className="flex w-fit items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white"><Plus size={15} />Nova rotina</button></div><div className="mb-5 grid gap-3 sm:grid-cols-3"><Info label="Rotinas ativas" value={routines.filter((item) => item.active).length} /><Info label="Previstas hoje" value={dueToday} /><Info label="Criadas hoje" value={executedToday} /></div><section className="overflow-hidden rounded-2xl border border-line bg-white">{routines.map((routine) => { const done = executed[routine.id] === todayKey; return <article key={routine.id} className="flex flex-col gap-4 border-b border-line p-5 last:border-0 sm:flex-row sm:items-center"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Repeat2 size={18} /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-medium">{routine.title}</h3><span className="rounded-md bg-background px-2 py-0.5 text-[9px] font-semibold text-muted">{routine.category}</span>{routine.active ? <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold text-emerald-700">Próxima: {formatNextRoutineDate(routine)}</span> : null}</div><div className="mt-2 flex flex-wrap gap-3 text-[10px] text-muted"><span className="flex items-center gap-1"><CalendarDays size={11} />{formatRoutineSchedule(routine)}</span><span className="flex items-center gap-1"><Clock3 size={11} />{routine.time}</span></div></div><div className="flex items-center gap-2"><button onClick={() => setRoutines((current) => current.map((item) => item.id === routine.id ? { ...item, active: !item.active } : item))} className={`relative h-6 w-11 rounded-full transition ${routine.active ? "bg-accent" : "bg-[#d7d9de]"}`} aria-label={routine.active ? "Desativar rotina" : "Ativar rotina"}><span className={`absolute top-1 size-4 rounded-full bg-white transition ${routine.active ? "left-6" : "left-1"}`} /></button><button disabled={done || !routine.active} onClick={() => runToday(routine)} className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-[10px] font-semibold ${done ? "bg-emerald-50 text-emerald-700" : "bg-background text-[#545966] hover:bg-accent-soft hover:text-accent disabled:opacity-40"}`}>{done ? <Check size={13} /> : <Play size={12} />}{done ? "Adicionada" : "Criar agora"}</button><button onClick={() => { setSelected(routine); setModalOpen(true); }} className="rounded-lg p-2 text-muted hover:bg-background" aria-label={`Editar ${routine.title}`}><MoreHorizontal size={16} /></button></div></article>;})}{routines.length === 0 ? <div className="py-16 text-center"><p className="text-sm font-semibold">Nenhuma rotina cadastrada</p><button onClick={openNew} className="mt-2 text-xs font-semibold text-accent">Criar primeira rotina</button></div> : null}</section></main>{modalOpen ? <RoutineModal key={selected?.id ?? "new"} routine={selected} onClose={() => setModalOpen(false)} onSave={saveRoutine} onDelete={deleteRoutine} /> : null}</AppShell>;
}

function RoutineModal({ routine, onClose, onSave, onDelete }: { routine: Routine | null; onClose: () => void; onSave: (routine: Routine) => void; onDelete: (id: string) => void }) {
  const initialSchedule = routineSchedule(routine ?? { cadence: "Dias úteis" });
  const [title, setTitle] = useState(routine?.title ?? "");
  const [category, setCategory] = useState(routine?.category ?? "Administrativo");
  const [time, setTime] = useState(routine?.time ?? "09:00");
  const [scheduleType, setScheduleType] = useState<RoutineScheduleType>(initialSchedule.type);
  const [weekdays, setWeekdays] = useState<number[]>(initialSchedule.weekdays);
  const [dayOfMonth, setDayOfMonth] = useState(initialSchedule.dayOfMonth);
  const scheduleDraft = { cadence: "", scheduleType, weekdays, dayOfMonth };
  const canSave = Boolean(title.trim()) && (scheduleType !== "weekly" || weekdays.length > 0);
  const toggleWeekday = (value: number) => setWeekdays((current) => current.includes(value) ? current.filter((day) => day !== value) : [...current, value]);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    onSave({
      id: routine?.id ?? crypto.randomUUID(),
      title: title.trim(),
      category: category.trim() || "Geral",
      cadence: formatRoutineSchedule(scheduleDraft),
      scheduleType,
      weekdays: scheduleType === "weekly" ? weekdays : undefined,
      dayOfMonth: scheduleType === "monthly" ? dayOfMonth : undefined,
      time,
      active: routine?.active ?? true,
    });
  };
  return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/45 px-4 py-6"><form onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl"><div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold">{routine ? "Editar rotina" : "Nova rotina"}</h2><p className="mt-1 text-xs text-muted">Defina exatamente quando ela deve acontecer.</p></div><button type="button" onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-background" aria-label="Fechar"><X size={18} /></button></div><div className="mt-6 space-y-4"><label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-muted">Nome da rotina</span><input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} className="form-control" placeholder="Ex.: Emitir nota fiscal" /></label><div className="grid gap-4 sm:grid-cols-2"><label><span className="mb-1.5 block text-[11px] font-semibold text-muted">Categoria</span><input value={category} onChange={(event) => setCategory(event.target.value)} className="form-control" /></label><label><span className="mb-1.5 block text-[11px] font-semibold text-muted">Horário</span><input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="form-control" /></label></div><label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-muted">Frequência</span><select value={scheduleType} onChange={(event) => setScheduleType(event.target.value as RoutineScheduleType)} className="form-control"><option value="weekdays">Dias úteis</option><option value="daily">Todos os dias</option><option value="weekly">Dias específicos da semana</option><option value="monthly">Todo mês</option></select></label>{scheduleType === "weekly" ? <fieldset><legend className="mb-2 text-[11px] font-semibold text-muted">Em quais dias?</legend><div className="grid grid-cols-7 gap-1.5">{weekdayOptions.map((day) => { const selected = weekdays.includes(day.value); return <button key={day.value} type="button" aria-pressed={selected} onClick={() => toggleWeekday(day.value)} className={`rounded-xl border px-1 py-2.5 text-[10px] font-semibold transition ${selected ? "border-accent bg-accent text-white" : "border-line text-muted hover:border-accent/40 hover:text-accent"}`}>{day.short}</button>; })}</div>{weekdays.length === 0 ? <p className="mt-2 text-[10px] font-medium text-rose-600">Escolha pelo menos um dia.</p> : null}</fieldset> : null}{scheduleType === "monthly" ? <label className="block"><span className="mb-1.5 block text-[11px] font-semibold text-muted">Dia do mês</span><input type="number" min={1} max={31} value={dayOfMonth} onChange={(event) => setDayOfMonth(Math.min(31, Math.max(1, Number(event.target.value) || 1)))} className="form-control" /><span className="mt-1.5 block text-[10px] text-muted">Escolha qualquer dia entre 1 e 31.</span></label> : null}<div className="rounded-xl border border-violet-100 bg-violet-50/60 p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-violet-600">Programação</p><p className="mt-1 text-xs font-medium text-violet-950">{formatRoutineSchedule(scheduleDraft)} às {time}</p></div></div><div className="mt-6 flex items-center justify-between">{routine ? <button type="button" onClick={() => onDelete(routine.id)} className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"><Trash2 size={14} />Excluir rotina</button> : <span />}<div className="flex gap-2"><button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2.5 text-xs font-semibold">Cancelar</button><button type="submit" disabled={!canSave} className="rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Salvar rotina</button></div></div></form></div>;
}

function Info({ label, value }: { label: string; value: number }) { return <div className="rounded-2xl border border-line bg-white p-5"><p className="text-2xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-[11px] text-muted">{label}</p></div>; }
