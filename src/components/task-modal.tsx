"use client";

import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { TASK_KIND_OPTIONS } from "@/lib/task-kinds";
import type { Task, TaskKind, TaskPriority } from "@/lib/types";
import { normalizeTaskSchedule, todayIso } from "@/lib/task-dates";

interface TaskModalProps {
  task: Task | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (task: Task) => void;
  onDelete: (id: string) => void;
}

const emptyTask: Task = { id: "", title: "", kind: "fazer", source: "manual", priority: "media", completed: false };

export function TaskModal({ task, defaultDate, onClose, onSave, onDelete }: TaskModalProps) {
  const [draft, setDraft] = useState<Task>(() => task ? normalizeTaskSchedule(task) : { ...emptyTask, id: crypto.randomUUID(), scheduledDate: defaultDate ?? todayIso() });

  const update = <K extends keyof Task>(key: K, value: Task[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const submit = (event: React.FormEvent) => { event.preventDefault(); if (draft.title.trim()) onSave({ ...draft, title: draft.title.trim() }); };

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-[#11131a]/40 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-5" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
      <form onSubmit={submit} className="w-full animate-enter rounded-t-3xl bg-white shadow-2xl sm:max-w-[560px] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <div><p id="task-modal-title" className="text-lg font-semibold tracking-tight">{task ? "Editar tarefa" : "Nova tarefa"}</p><p className="mt-0.5 text-xs text-muted">Organize o que precisa acontecer.</p></div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-muted hover:bg-background" aria-label="Fechar"><X size={19} /></button>
        </div>
        <div className="space-y-5 px-6 py-6">
          <label className="block"><span className="mb-2 block text-xs font-medium text-foreground">Tarefa</span><input autoFocus value={draft.title} onChange={(e) => update("title", e.target.value)} placeholder="O que você precisa fazer?" className="h-12 w-full rounded-xl border border-line bg-input px-4 text-sm outline-none transition focus:border-accent focus:bg-white focus:ring-4 focus:ring-accent/10" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo"><select value={draft.kind} onChange={(e) => update("kind", e.target.value as TaskKind)} className="form-control">{TASK_KIND_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field>
            <Field label="Prioridade"><select value={draft.priority} onChange={(e) => update("priority", e.target.value as TaskPriority)} className="form-control"><option value="alta">Alta</option><option value="media">Média</option><option value="baixa">Baixa</option></select></Field>
            <Field label="Cliente"><input value={draft.client ?? ""} onChange={(e) => update("client", e.target.value)} placeholder="Opcional" className="form-control" /></Field>
            <Field label="Data"><input type="date" value={draft.scheduledDate ?? ""} onChange={(e) => update("scheduledDate", e.target.value || undefined)} className="form-control" /></Field>
            <Field label="Horário"><input type="time" value={draft.scheduledTime ?? ""} onChange={(e) => update("scheduledTime", e.target.value || undefined)} className="form-control" /></Field>
          </div>
          <Field label="Observações"><textarea value={draft.notes ?? ""} onChange={(e) => update("notes", e.target.value)} rows={3} placeholder="Contexto, links ou detalhes importantes" className="form-control min-h-24 resize-none py-3" /></Field>
        </div>
        <div className="flex items-center justify-between border-t border-line px-6 py-4">
          {task ? <button type="button" onClick={() => onDelete(task.id)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"><Trash2 size={15} />Excluir</button> : <span />}
          <div className="flex gap-2"><button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-xs font-medium text-muted hover:bg-background">Cancelar</button><button type="submit" className="app-primary-button rounded-xl px-5 py-2.5 text-xs font-semibold">Salvar tarefa</button></div>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block"><span className="mb-2 block text-xs font-medium text-foreground">{label}</span>{children}</label>; }
