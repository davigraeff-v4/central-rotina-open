"use client";

import type { AppStateKey } from "@/lib/app-state-store";
import { fetchJson } from "@/lib/google-data";
import { useCallback, useEffect, useRef } from "react";
import useSWR from "swr";

interface StateResponse<T> {
  exists: boolean;
  value: T | null;
}

export function useBackendState<T>(key: AppStateKey, initialValue: T, legacyStorageKey?: string) {
  const endpoint = `/api/state/${key}`;
  const { data, error, isLoading, mutate } = useSWR<StateResponse<T>>(endpoint, fetchJson, { revalidateOnFocus: false });
  const hydrated = useRef(false);
  const writeQueue = useRef(Promise.resolve());
  const value = data?.exists && data.value !== null ? data.value : initialValue;

  const persist = useCallback((next: T) => {
    void mutate({ exists: true, value: next }, false);
    writeQueue.current = writeQueue.current.catch(() => undefined).then(async () => {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: next }),
      });
      if (!response.ok) throw new Error("Não foi possível salvar os dados no servidor.");
    });
  }, [endpoint, mutate]);

  useEffect(() => {
    if (!data || hydrated.current) return;
    hydrated.current = true;
    if (data.exists && data.value !== null) return;

    let migrated = initialValue;
    if (legacyStorageKey) {
      const stored = localStorage.getItem(legacyStorageKey);
      if (stored) {
        try { migrated = JSON.parse(stored) as T; } catch {}
      }
    }
    persist(migrated);
  }, [data, initialValue, legacyStorageKey, persist]);

  const updateValue = useCallback((next: T | ((current: T) => T)) => {
    const resolved = typeof next === "function" ? (next as (current: T) => T)(value) : next;
    persist(resolved);
  }, [persist, value]);

  const refresh = useCallback(async () => {
    await mutate();
  }, [mutate]);

  return [value, updateValue, { error, isLoading: isLoading || !data, refresh }] as const;
}
