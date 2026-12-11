import type { Routine } from "@/lib/types";

export const initialRoutines: Routine[] = [
  { id: "routine-1", title: "Weekly", cadence: "Toda segunda", time: "08:30", active: true, category: "Planejamento" },
  { id: "routine-2", title: "Saúde dos clientes", cadence: "Toda segunda", time: "09:00", active: true, category: "Clientes" },
  { id: "routine-3", title: "Verificar grupos e novas demandas", cadence: "Dias úteis", time: "09:00", active: true, category: "Comunicação" },
  { id: "routine-4", title: "Revisar tasks dos check-ins", cadence: "Dias úteis", time: "17:30", active: true, category: "Ekyte" },
  { id: "routine-5", title: "Sprint Review", cadence: "Toda sexta", time: "17:00", active: true, category: "Sprint" },
  { id: "routine-6", title: "Emitir nota fiscal", cadence: "Dia 15 de cada mês", scheduleType: "monthly", dayOfMonth: 15, time: "10:00", active: false, category: "Administrativo" },
];
