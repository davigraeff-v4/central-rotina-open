"use client";

import { useEffect } from "react";
import { mutate } from "swr";

let materializationRequest: Promise<void> | null = null;

function materializeToday() {
  if (!materializationRequest) {
    materializationRequest = fetch("/api/automations/routines", { method: "POST" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível materializar as rotinas.");
        const result = await response.json() as { created?: unknown[] };
        if (result.created?.length) {
          await Promise.all([
            mutate("/api/state/tasks"),
            mutate("/api/state/routine-executions"),
          ]);
        }
      })
      .catch(() => undefined);
  }
  return materializationRequest;
}

export function useRoutineMaterialization() {
  useEffect(() => {
    void materializeToday();
  }, []);
}
