"use client";

import { AppShell } from "@/components/app-shell";
import { TaskModal } from "@/components/task-modal";
import { TaskRow } from "@/components/task-row";
import { initialTasks } from "@/lib/mock-data";
import {
  addDays,
  formatDateLong,
  formatMonth,
  formatWeekRange,
  monthGrid,
  parseIsoDate,
  startOfMonth,
  startOfWeek,
  taskDate,
  timeFromLegacyLabel,
  todayIso,
} from "@/lib/task-dates";
import { matchesTaskTimeFilter, sortTasksByTime, type TaskTimeFilter } from "@/lib/task-order";
import { TASK_KIND_LABELS, TASK_KIND_OPTIONS, TASK_KIND_PLANNER_STYLES } from "@/lib/task-kinds";
import type { Task, TaskKind, TaskPriority } from "@/lib/types";
import { useTasks } from "@/lib/use-tasks";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clock3,
  GripVertical,
  ListFilter,
  Plus,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";

type StatusFilter = "all" | "open" | "done";
type PlannerView = "day" | "week" | "month";

const weekdayLabels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const priorityStyles: Record<TaskPriority, string> = {
  alta: "bg-rose-50 text-rose-700",
  media: "bg-amber-50 text-amber-700",
  baixa: "bg-slate-100 text-slate-600",
};

export function TasksWorkspace() {
  const { tasks, saveTask, deleteTask, toggleTask, reorderTask, moveTask, moveTaskToTop } = useTasks(initialTasks);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [kind, setKind] = useState<"all" | TaskKind>("all");
  const [priority, setPriority] = useState<"all" | TaskPriority>("all");
  const [timeFilter, setTimeFilter] = useState<TaskTimeFilter>("all");
  const [view, setView] = useState<PlannerView>("week");
  const [anchorDate, setAnchorDate] = useState(todayIso);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [newTaskDate, setNewTaskDate] = useState(todayIso);
  const [modalOpen, setModalOpen] = useState(false);

  const visible = useMemo(() => tasks.filter((task) => {
    const matchesText = `${task.title} ${task.client ?? ""}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = status === "all" || (status === "done" ? task.completed : !task.completed);
    const matchesKind = kind === "all" || task.kind === kind;
    const matchesPriority = priority === "all" || task.priority === priority;
    return matchesText && matchesStatus && matchesKind && matchesPriority && matchesTaskTimeFilter(task, timeFilter);
  }), [kind, priority, search, status, tasks, timeFilter]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    visible.forEach((task) => {
      const date = taskDate(task);
      if (!date) return;
      map.set(date, [...(map.get(date) ?? []), task]);
    });
    map.forEach((items, date) => map.set(date, sortTasksByTime(items)));
    return map;
  }, [visible]);

  const unscheduled = visible.filter((task) => !taskDate(task));
  const weekStart = startOfWeek(anchorDate);
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const monthDays = monthGrid(anchorDate);
  const today = todayIso();

  const openNew = (date = anchorDate) => {
    setSelectedTask(null);
    setNewTaskDate(date);
    setModalOpen(true);
  };
  const edit = (task: Task) => { setSelectedTask(task); setModalOpen(true); };
  const save = (task: Task) => { saveTask(task); setModalOpen(false); };
  const remove = (id: string) => { deleteTask(id); setModalOpen(false); };
  const navigate = (direction: -1 | 1) => {
    const amount = view === "day" ? direction : view === "week" ? direction * 7 : 0;
    if (view === "month") {
      const date = parseIsoDate(anchorDate);
      date.setMonth(date.getMonth() + direction, 1);
      setAnchorDate(startOfMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`));
    } else setAnchorDate(addDays(anchorDate, amount));
  };
  const periodLabel = view === "day" ? capitalize(formatDateLong(anchorDate)) : view === "week" ? formatWeekRange(weekStart) : capitalize(formatMonth(anchorDate));

  return (
    <AppShell onNewTask={() => openNew(today)}>
      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-7 lg:px-8">
        <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div><p className="text-xs font-medium text-accent">Seu espaço de execução</p><h1 className="mt-2 text-[30px] font-semibold tracking-[-.04em]">Minhas tarefas</h1><p className="mt-1 text-sm text-muted">Planeje o que precisa acontecer em cada dia da sua semana.</p></div>
          <div className="inline-flex self-start rounded-xl border border-line bg-card p-1">
            {(["day", "week", "month"] as PlannerView[]).map((item) => <button key={item} onClick={() => setView(item)} className={`rounded-lg px-4 py-2 text-xs font-medium transition ${view === item ? "bg-accent text-white shadow-sm" : "text-muted hover:bg-background"}`}>{item === "day" ? "Dia" : item === "week" ? "Semana" : "Mês"}</button>)}
          </div>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-3">
          <Summary label="Abertas" value={tasks.filter((task) => !task.completed).length} icon={CircleDot} tone="violet" />
          <Summary label="Prioritárias" value={tasks.filter((task) => !task.completed && task.priority === "alta").length} icon={ListFilter} tone="amber" />
          <Summary label="Concluídas" value={tasks.filter((task) => task.completed).length} icon={CheckCircle2} tone="green" />
        </div>

        <section className="overflow-hidden rounded-2xl border border-line bg-card">
          <div className="border-b border-line p-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <button onClick={() => navigate(-1)} className="grid size-10 place-items-center rounded-xl border border-line text-muted hover:bg-background" aria-label="Período anterior"><ChevronLeft size={17} /></button>
                <button onClick={() => setAnchorDate(today)} className="h-10 rounded-xl border border-line px-3 text-xs font-medium text-[#454a55] hover:bg-background">Hoje</button>
                <button onClick={() => navigate(1)} className="grid size-10 place-items-center rounded-xl border border-line text-muted hover:bg-background" aria-label="Próximo período"><ChevronRight size={17} /></button>
                <div className="ml-2 min-w-0 flex-1"><p className="text-sm font-semibold capitalize text-[#252832]">{periodLabel}</p><p className="mt-0.5 text-[10px] text-muted">{visible.length} tarefas nos filtros atuais · ordenadas por horário</p></div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_repeat(4,minmax(140px,auto))]">
                <div className="relative min-w-0"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar tarefa ou cliente" className="h-10 w-full rounded-xl border border-line bg-input pl-10 pr-4 text-xs outline-none focus:border-accent focus:ring-4 focus:ring-accent/10" /></div>
                <select aria-label="Filtrar por status" value={status} onChange={(event) => setStatus(event.target.value as StatusFilter)} className="h-10 min-w-0 rounded-xl border border-line bg-white px-3 text-xs text-[#454a55] outline-none focus:border-accent"><option value="all">Todos os status</option><option value="open">Abertas</option><option value="done">Concluídas</option></select>
                <select aria-label="Filtrar por tipo" value={kind} onChange={(event) => setKind(event.target.value as "all" | TaskKind)} className="h-10 min-w-0 rounded-xl border border-line bg-white px-3 text-xs text-[#454a55] outline-none focus:border-accent"><option value="all">Todos os tipos</option>{TASK_KIND_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
                <select aria-label="Filtrar por prioridade" value={priority} onChange={(event) => setPriority(event.target.value as "all" | TaskPriority)} className="h-10 min-w-0 rounded-xl border border-line bg-white px-3 text-xs text-[#454a55] outline-none focus:border-accent"><option value="all">Todas as prioridades</option><option value="alta">Prioridade alta</option><option value="media">Prioridade média</option><option value="baixa">Prioridade baixa</option></select>
                <select aria-label="Filtrar por horário" value={timeFilter} onChange={(event) => setTimeFilter(event.target.value as TaskTimeFilter)} className="h-10 min-w-0 rounded-xl border border-line bg-white px-3 text-xs text-[#454a55] outline-none focus:border-accent"><option value="all">Todos os horários</option><option value="morning">Manhã · antes de 12h</option><option value="afternoon">Tarde · 12h às 18h</option><option value="evening">Noite · a partir de 18h</option><option value="unscheduled">Sem horário</option></select>
              </div>
            </div>
          </div>

          {view === "day" && <DayView date={anchorDate} tasks={tasksByDate.get(anchorDate) ?? []} onNew={openNew} onEdit={edit} onToggle={toggleTask} onMoveToTop={moveTaskToTop} onReorder={reorderTask} />}
          {view === "week" && <WeekView days={weekDays} tasksByDate={tasksByDate} today={today} onNew={openNew} onEdit={edit} onToggle={toggleTask} onMove={moveTask} />}
          {view === "month" && <MonthView days={monthDays} anchorDate={anchorDate} tasksByDate={tasksByDate} today={today} onSelect={(date) => { setAnchorDate(date); setView("day"); }} onNew={openNew} onEdit={edit} onToggle={toggleTask} />}

          {unscheduled.length > 0 && <div className="border-t border-line p-4"><p className="mb-3 text-xs font-semibold text-muted">Sem data definida</p><div className="overflow-hidden rounded-xl border border-line">{unscheduled.map((task) => <TaskRow key={task.id} task={task} onToggle={toggleTask} onEdit={edit} />)}</div></div>}
        </section>
      </main>
      {modalOpen && <TaskModal key={selectedTask?.id ?? `new-${newTaskDate}`} task={selectedTask} defaultDate={newTaskDate} onClose={() => setModalOpen(false)} onSave={save} onDelete={remove} />}
    </AppShell>
  );
}

function DayView({ date, tasks, onNew, onEdit, onToggle, onMoveToTop, onReorder }: { date: string; tasks: Task[]; onNew: (date: string) => void; onEdit: (task: Task) => void; onToggle: (id: string) => void; onMoveToTop: (id: string) => void; onReorder: (id: string, targetId: string) => void }) {
  const untimedTasks = tasks.filter((task) => !timeFromLegacyLabel(task));
  return <div><div className="flex items-center justify-between border-b border-line px-5 py-4"><div><p className="text-sm font-semibold capitalize">{formatDateLong(date)}</p><p className="mt-0.5 text-[11px] text-muted">{tasks.filter((task) => !task.completed).length} pendentes · horários mais cedo aparecem primeiro</p></div><AddButton onClick={() => onNew(date)} /></div>{tasks.map((task) => { const untimedIndex = untimedTasks.findIndex((item) => item.id === task.id); const canReorder = untimedIndex >= 0; return <TaskRow key={task.id} task={task} onToggle={onToggle} onEdit={onEdit} onMoveToTop={canReorder ? onMoveToTop : undefined} onMoveUp={canReorder ? () => untimedIndex > 0 && onReorder(task.id, untimedTasks[untimedIndex - 1].id) : undefined} onMoveDown={canReorder ? () => untimedIndex < untimedTasks.length - 1 && onReorder(task.id, untimedTasks[untimedIndex + 1].id) : undefined} moveUpDisabled={untimedIndex <= 0} moveDownDisabled={untimedIndex < 0 || untimedIndex === untimedTasks.length - 1} />; })}{tasks.length === 0 && <EmptyDay onNew={() => onNew(date)} />}</div>;
}

function WeekView({ days, tasksByDate, today, onNew, onEdit, onToggle, onMove }: { days: string[]; tasksByDate: Map<string, Task[]>; today: string; onNew: (date: string) => void; onEdit: (task: Task) => void; onToggle: (id: string) => void; onMove: (id: string, date: string, beforeId?: string) => void }) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ date: string; beforeId?: string } | null>(null);
  const finishDrag = () => { setDraggedId(null); setDropTarget(null); };
  const drop = (event: React.DragEvent, date: string, beforeId?: string) => {
    event.preventDefault();
    event.stopPropagation();
    const id = draggedId || event.dataTransfer.getData("text/plain");
    if (id) onMove(id, date, beforeId);
    finishDrag();
  };

  return <div><div className="flex items-center gap-2 border-b border-line bg-violet-50/40 px-4 py-2 text-[10px] font-medium text-violet-700"><GripVertical size={13} /><span>Arraste para mudar o dia. Dentro de cada dia, os horários mais cedo ficam primeiro.</span></div><div className="overflow-x-auto"><div className="grid min-w-[1120px] grid-cols-7 divide-x divide-line">{days.map((date, index) => { const items = tasksByDate.get(date) ?? []; const isToday = date === today; const isColumnTarget = dropTarget?.date === date && !dropTarget.beforeId; return <div key={date} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setDropTarget((current) => current?.date === date && !current.beforeId ? current : { date }); }} onDrop={(event) => drop(event, date)} className={`min-h-[430px] transition-colors ${isColumnTarget ? "bg-violet-50 ring-2 ring-inset ring-accent/30" : isToday ? "bg-violet-50/30" : "bg-white"}`}><div className="flex items-center justify-between border-b border-line px-3 py-3"><div><p className={`text-[10px] font-semibold uppercase tracking-wide ${isToday ? "text-accent" : "text-muted"}`}>{weekdayLabels[index]}</p><p className={`mt-1 grid size-7 place-items-center rounded-full text-sm font-semibold ${isToday ? "bg-accent text-white" : "text-[#252832]"}`}>{parseIsoDate(date).getDate()}</p></div><button onClick={() => onNew(date)} className="grid size-7 place-items-center rounded-lg text-muted hover:bg-white hover:text-accent" aria-label={`Nova tarefa em ${formatDateLong(date)}`}><Plus size={15} /></button></div><div className="space-y-2 p-2.5">{items.map((task) => <PlannerTaskCard key={task.id} task={task} dragging={draggedId === task.id} dropBefore={dropTarget?.beforeId === task.id} onEdit={onEdit} onToggle={onToggle} onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", task.id); setDraggedId(task.id); setDropTarget(null); }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "move"; if (draggedId !== task.id) setDropTarget((current) => current?.date === date && current.beforeId === task.id ? current : { date, beforeId: task.id }); }} onDrop={(event) => drop(event, date, task.id)} onDragEnd={finishDrag} />)}{items.length === 0 && <button onClick={() => onNew(date)} className="w-full rounded-xl border border-dashed border-line px-2 py-6 text-[10px] text-muted hover:border-accent/40 hover:bg-white hover:text-accent">+ Adicionar tarefa</button>}</div></div>; })}</div></div></div>;
}

function MonthView({ days, anchorDate, tasksByDate, today, onSelect, onNew, onEdit, onToggle }: { days: string[]; anchorDate: string; tasksByDate: Map<string, Task[]>; today: string; onSelect: (date: string) => void; onNew: (date: string) => void; onEdit: (task: Task) => void; onToggle: (id: string) => void }) {
  const anchorMonth = parseIsoDate(anchorDate).getMonth();
  return <div className="overflow-x-auto"><div className="min-w-[980px]"><div className="grid grid-cols-7 border-b border-line bg-[#fafbfc]">{weekdayLabels.map((label) => <div key={label} className="px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</div>)}</div><div className="grid grid-cols-7">{days.map((date) => { const items = tasksByDate.get(date) ?? []; const outside = parseIsoDate(date).getMonth() !== anchorMonth; const isToday = date === today; return <div key={date} onDoubleClick={() => onNew(date)} className={`min-h-[138px] border-b border-r border-line p-2 last:border-r-0 ${outside ? "bg-[#fafbfc] text-muted" : "bg-white"}`}><button onClick={() => onSelect(date)} className={`mb-1.5 grid size-7 place-items-center rounded-full text-xs font-semibold ${isToday ? "bg-accent text-white" : "hover:bg-background"}`}>{parseIsoDate(date).getDate()}</button><div className="space-y-1">{items.slice(0, 3).map((task) => <button key={task.id} onClick={() => onEdit(task)} className={`flex w-full items-center gap-1.5 truncate rounded-md px-1.5 py-1 text-left text-[10px] ${task.completed ? "bg-slate-50 text-muted line-through" : TASK_KIND_PLANNER_STYLES[task.kind]}`}><span onClick={(event) => { event.stopPropagation(); onToggle(task.id); }} className={`grid size-3.5 shrink-0 place-items-center rounded border ${task.completed ? "border-accent bg-accent text-white" : "border-current/30"}`}><Check size={9} /></span><span className="truncate">{task.title}</span></button>)}{items.length > 3 && <button onClick={() => onSelect(date)} className="px-1.5 text-[10px] font-medium text-accent">+{items.length - 3} tarefas</button>}</div></div>; })}</div></div></div>;
}

function PlannerTaskCard({ task, dragging, dropBefore, onEdit, onToggle, onDragStart, onDragOver, onDrop, onDragEnd }: { task: Task; dragging: boolean; dropBefore: boolean; onEdit: (task: Task) => void; onToggle: (id: string) => void; onDragStart: (event: React.DragEvent<HTMLDivElement>) => void; onDragOver: (event: React.DragEvent<HTMLDivElement>) => void; onDrop: (event: React.DragEvent<HTMLDivElement>) => void; onDragEnd: () => void }) {
  return <div draggable onDragStart={onDragStart} onDragOver={onDragOver} onDrop={onDrop} onDragEnd={onDragEnd} className={`group relative cursor-grab rounded-xl border bg-white p-2.5 shadow-[0_3px_12px_rgba(19,24,35,.04)] transition active:cursor-grabbing ${dropBefore ? "border-accent before:absolute before:-top-1.5 before:inset-x-1 before:h-0.5 before:rounded-full before:bg-accent" : "border-line"} ${dragging ? "scale-[.98] opacity-35" : task.completed ? "opacity-55" : ""}`}><div className="flex items-start gap-1.5"><GripVertical size={13} className="mt-0.5 shrink-0 text-[#c4c6cc] transition group-hover:text-accent" aria-hidden /><button onClick={() => onToggle(task.id)} className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded border ${task.completed ? "border-accent bg-accent text-white" : "border-[#cfd2d9] text-transparent hover:border-accent"}`} aria-label={task.completed ? "Reabrir tarefa" : "Concluir tarefa"}><Check size={10} strokeWidth={3} /></button><button onClick={() => onEdit(task)} className="min-w-0 flex-1 text-left"><p className={`line-clamp-3 text-[11px] font-medium leading-4 text-[#252832] ${task.completed ? "line-through" : ""}`}>{task.title}</p>{task.client && <p className="mt-1 truncate text-[9px] text-muted">{task.client}</p>}<div className="mt-2 flex flex-wrap items-center gap-1"><span className={`rounded px-1.5 py-0.5 text-[8px] font-semibold ${TASK_KIND_PLANNER_STYLES[task.kind]}`}>{TASK_KIND_LABELS[task.kind]}</span><span className={`rounded px-1.5 py-0.5 text-[8px] font-semibold capitalize ${priorityStyles[task.priority]}`}>{task.priority}</span>{timeFromLegacyLabel(task) && <span className="ml-auto flex items-center gap-0.5 text-[9px] text-muted"><Clock3 size={9} />{timeFromLegacyLabel(task)}</span>}</div></button></div></div>;
}

function EmptyDay({ onNew }: { onNew: () => void }) { return <div className="grid place-items-center py-20 text-center"><div className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent"><CalendarDays size={20} /></div><p className="mt-4 text-sm font-medium">Nenhuma tarefa neste dia</p><p className="mt-1 text-xs text-muted">Aproveite o espaço livre ou planeje uma nova entrega.</p><button onClick={onNew} className="mt-4 text-xs font-semibold text-accent">+ Adicionar tarefa</button></div>; }
function AddButton({ onClick }: { onClick: () => void }) { return <button onClick={onClick} className="app-primary-button flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"><Plus size={14} />Nova tarefa</button>; }
function capitalize(value: string) { return value.charAt(0).toLocaleUpperCase("pt-BR") + value.slice(1); }
function Summary({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof CircleDot; tone: "violet" | "amber" | "green" }) { const style = { violet: "bg-accent-soft text-accent", amber: "bg-amber-50 text-amber-700", green: "bg-emerald-50 text-emerald-700" }[tone]; return <div className="rounded-2xl border border-line bg-card p-4 sm:p-5"><div className={`mb-3 grid size-8 place-items-center rounded-lg ${style}`}><Icon size={16} /></div><p className="text-2xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-[11px] text-muted">{label}</p></div>; }
