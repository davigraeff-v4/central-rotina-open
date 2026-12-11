import type { DashboardStat, ScheduleItem, Task } from "@/lib/types";

export const initialTasks: Task[] = [
  { id: "seed-1", title: "Weekly da equipe", kind: "rotina", source: "manual", priority: "media", dueLabel: "Hoje", completed: true },
  { id: "seed-2", title: "Revisar prioridades da semana", kind: "fazer", source: "manual", priority: "alta", dueLabel: "Hoje, 09:30", completed: false },
  { id: "seed-3", title: "Marcar reunião com Cliente Exemplo", kind: "fazer", source: "manual", priority: "media", client: "Cliente Exemplo", dueLabel: "Hoje", completed: false },
  { id: "seed-4", title: "Validar entrega do mês", kind: "validar", source: "manual", priority: "alta", client: "Cliente Exemplo", dueLabel: "Hoje", completed: false },
  { id: "seed-5", title: "Kick-off Cliente Demo", kind: "reuniao", source: "manual", priority: "alta", client: "Cliente Demo", dueLabel: "Hoje", completed: false },
  { id: "seed-6", title: "Demandas trimestrais Cliente Demo", kind: "fazer", source: "manual", priority: "media", client: "Cliente Demo", dueLabel: "Hoje", completed: false },
];

export const schedule: ScheduleItem[] = [
  { id: "event-1", time: "08:30", endTime: "09:00", title: "Weekly da equipe", type: "meeting" },
  { id: "event-2", time: "09:30", endTime: "12:00", title: "Sprint Growth", type: "meeting" },
  { id: "event-3", time: "13:30", endTime: "14:15", title: "Bloco de execução", type: "focus" },
  { id: "event-4", time: "14:30", endTime: "15:30", title: "Check-in Cliente Exemplo", type: "meeting", client: "Cliente Exemplo" },
];

export const stats: DashboardStat[] = [
  { label: "Para fazer", value: 12, detail: "6 prioritárias", tone: "violet" },
  { label: "Para acompanhar", value: 5, detail: "2 aguardando cliente", tone: "amber" },
  { label: "Atrasadas no Ekyte", value: 4, detail: "1 crítica", tone: "rose" },
  { label: "Concluídas na semana", value: 18, detail: "+12% vs. semana anterior", tone: "emerald" },
];
