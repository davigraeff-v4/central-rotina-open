import type { TaskKind } from "@/lib/types";

export const TASK_KIND_LABELS: Record<TaskKind, string> = {
  fazer: "Fazer",
  cobrar: "Cobrar",
  validar: "Validar",
  decidir: "Decidir",
  aguardar: "Aguardar cliente",
  reuniao: "Reunião",
  rotina: "Rotina",
};

export const TASK_KIND_STYLES: Record<TaskKind, string> = {
  fazer: "bg-violet-50 text-violet-700",
  cobrar: "bg-amber-50 text-amber-700",
  validar: "bg-blue-50 text-blue-700",
  decidir: "bg-rose-50 text-rose-700",
  aguardar: "bg-slate-100 text-slate-600",
  reuniao: "bg-sky-50 text-sky-700",
  rotina: "bg-emerald-50 text-emerald-700",
};

export const TASK_KIND_PLANNER_STYLES: Record<TaskKind, string> = {
  ...TASK_KIND_STYLES,
  fazer: "bg-accent-soft text-accent",
};

const TASK_KIND_ORDER = ["fazer", "cobrar", "validar", "decidir", "aguardar", "reuniao", "rotina"] as const satisfies readonly TaskKind[];

export const TASK_KIND_OPTIONS = TASK_KIND_ORDER.map((value) => ({
  value,
  label: TASK_KIND_LABELS[value],
}));
