import { ArrowUpToLine, CalendarClock, Check, ChevronDown, ChevronRight, ChevronUp, FileText, Mail, Pencil, Repeat2, Sparkles, Video } from "lucide-react";
import { formatTaskSchedule } from "@/lib/task-dates";
import { TASK_KIND_LABELS, TASK_KIND_STYLES } from "@/lib/task-kinds";
import type { Task, TaskPriority, TaskSource } from "@/lib/types";

interface TaskRowProps {
  task: Task;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onMoveToTop?: (id: string) => void;
  onMoveUp?: (id: string) => void;
  onMoveDown?: (id: string) => void;
  moveUpDisabled?: boolean;
  moveDownDisabled?: boolean;
}

const priorityStyles: Record<TaskPriority, string> = {
  alta: "bg-rose-50 text-rose-700",
  media: "bg-amber-50 text-amber-700",
  baixa: "bg-slate-100 text-slate-600",
};

const sourceIcons: Record<TaskSource, typeof Mail> = { manual: Pencil, rotina: Repeat2, reuniao: Video, gmail: Mail, ekyte: Sparkles, notion: FileText };

export function TaskRow({ task, onToggle, onEdit, onMoveToTop, onMoveUp, onMoveDown, moveUpDisabled, moveDownDisabled }: TaskRowProps) {
  const SourceIcon = sourceIcons[task.source];
  return (
    <div className={`group flex items-start gap-3 border-b border-line bg-card px-4 py-4 transition last:border-0 hover:bg-input sm:px-5 ${task.completed ? "opacity-65" : ""}`}>
      <button onClick={() => onToggle(task.id)} aria-label={task.completed ? "Reabrir tarefa" : "Concluir tarefa"} className={`mt-0.5 grid size-[22px] shrink-0 place-items-center rounded-[7px] border transition ${task.completed ? "border-accent bg-accent text-white" : "border-line bg-card text-transparent hover:border-accent"}`}><Check size={14} strokeWidth={3} /></button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className={`text-[14px] font-medium leading-5 text-foreground ${task.completed ? "line-through" : ""}`}>{task.title}</p>
          <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${TASK_KIND_STYLES[task.kind]}`}>{TASK_KIND_LABELS[task.kind]}</span>
          <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize ${priorityStyles[task.priority]}`}>{task.priority}</span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
          <span className="flex items-center gap-1"><SourceIcon size={12} />{task.source === "ekyte" ? "Ekyte" : task.source === "reuniao" ? "reunião" : task.source}</span>
          {task.client && <span>{task.client}</span>}
          {(task.scheduledDate || task.dueLabel) && <span className="flex items-center gap-1"><CalendarClock size={12} />{formatTaskSchedule(task)}</span>}
        </div>
      </div>
      {onMoveToTop && onMoveUp && onMoveDown ? <div className="mt-0.5 flex shrink-0 items-center rounded-lg border border-line bg-white p-0.5">
        <button onClick={() => onMoveToTop(task.id)} disabled={moveUpDisabled} title="Mover para o topo" aria-label={`Mover ${task.title} para o topo`} className="rounded-md p-1 text-muted hover:bg-accent-soft hover:text-accent disabled:cursor-not-allowed disabled:opacity-25"><ArrowUpToLine size={13} /></button>
        <button onClick={() => onMoveUp(task.id)} disabled={moveUpDisabled} title="Subir" aria-label={`Subir ${task.title}`} className="rounded-md p-1 text-muted hover:bg-accent-soft hover:text-accent disabled:cursor-not-allowed disabled:opacity-25"><ChevronUp size={13} /></button>
        <button onClick={() => onMoveDown(task.id)} disabled={moveDownDisabled} title="Descer" aria-label={`Descer ${task.title}`} className="rounded-md p-1 text-muted hover:bg-accent-soft hover:text-accent disabled:cursor-not-allowed disabled:opacity-25"><ChevronDown size={13} /></button>
      </div> : null}
      <button onClick={() => onEdit(task)} aria-label={`Editar ${task.title}`} className="mt-1 rounded-lg p-1.5 text-muted opacity-60 transition hover:bg-background hover:text-accent group-hover:opacity-100"><ChevronRight size={17} /></button>
    </div>
  );
}
