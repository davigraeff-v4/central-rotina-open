"use client";

import type { Task } from "@/lib/types";
import { useBackendState } from "@/lib/use-backend-state";
import { normalizeTaskSchedule, todayIso } from "@/lib/task-dates";
import { moveTask } from "@/lib/task-order";
import { useEffect } from "react";

const storageKey = "central-rotina-tasks-v2";

export function useTasks(initialTasks: Task[]) {
  const [tasks, setTasks, state] = useBackendState("tasks", initialTasks, storageKey);

  useEffect(() => {
    if (state.isLoading || !tasks.some((task) => !task.scheduledDate && task.dueLabel)) return;
    const referenceDate = todayIso();
    const timer = window.setTimeout(() => {
      setTasks((current) => current.map((task) => normalizeTaskSchedule(task, referenceDate)));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [setTasks, state.isLoading, tasks]);

  const updateTasks = (updater: (current: Task[]) => Task[]) => {
    setTasks((current) => {
      const next = updater(current);
      return next;
    });
  };

  return {
    tasks,
    saveTask(task: Task) {
      updateTasks((current) => current.some((item) => item.id === task.id)
        ? current.map((item) => item.id === task.id ? task : item)
        : [task, ...current]);
    },
    deleteTask(id: string) { updateTasks((current) => current.filter((task) => task.id !== id)); },
    toggleTask(id: string) { updateTasks((current) => current.map((task) => task.id === id ? { ...task, completed: !task.completed } : task)); },
    addTask(task: Task) { updateTasks((current) => [task, ...current]); },
    moveTask(id: string, scheduledDate: string, beforeId?: string) {
      updateTasks((current) => moveTask(current, id, scheduledDate, beforeId));
    },
    reorderTask(id: string, targetId: string) {
      updateTasks((current) => {
        const fromIndex = current.findIndex((task) => task.id === id);
        const targetIndex = current.findIndex((task) => task.id === targetId);
        if (fromIndex < 0 || targetIndex < 0 || fromIndex === targetIndex) return current;
        const next = [...current];
        [next[fromIndex], next[targetIndex]] = [next[targetIndex], next[fromIndex]];
        return next;
      });
    },
    moveTaskToTop(id: string) {
      updateTasks((current) => {
        const index = current.findIndex((task) => task.id === id);
        if (index <= 0) return current;
        const next = [...current];
        const [task] = next.splice(index, 1);
        next.unshift(task);
        return next;
      });
    },
    state,
  };
}
