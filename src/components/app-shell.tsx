"use client";

import { AppSidebar } from "@/components/app-sidebar";
import { useCurrentUser } from "@/lib/use-current-user";
import { GlobalSearch } from "@/components/global-search";
import { NotificationCenter } from "@/components/notification-center";
import { useRoutineMaterialization } from "@/lib/use-routine-materialization";
import { TASK_TIME_ZONE } from "@/lib/task-dates";
import { Menu, Moon, Plus, Sun } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const THEME_EVENT = "central-rotina-theme-change";
const subscribeToTheme = (onStoreChange: () => void) => {
  window.addEventListener(THEME_EVENT, onStoreChange);
  return () => window.removeEventListener(THEME_EVENT, onStoreChange);
};
const getThemeSnapshot = () => document.documentElement.classList.contains("dark");
const getServerThemeSnapshot = () => false;

interface AppShellProps {
  children: React.ReactNode;
  onNewTask?: () => void;
}

export function AppShell({ children, onNewTask }: AppShellProps) {
  useRoutineMaterialization();
  const user = useCurrentUser();
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: TASK_TIME_ZONE }));
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const darkMode = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);
  const dateLabel = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TASK_TIME_ZONE });

  const toggleTheme = () => {
    const next = !darkMode;
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("central-rotina-theme", next ? "dark" : "light");
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b border-line/70 bg-white/85 px-4 backdrop-blur-xl sm:px-7">
          <button onClick={() => setSidebarOpen(true)} className="mr-3 rounded-xl p-2 text-muted hover:bg-background lg:hidden" aria-label="Abrir menu"><Menu size={20} /></button>
          <div className="min-w-0 flex-1"><p className="truncate text-xs capitalize text-muted">{dateLabel}</p><p className="truncate text-sm font-semibold tracking-tight">{greeting}{user.firstName ? `, ${user.firstName}` : ""}</p></div>
          <div className="flex items-center gap-1.5"><GlobalSearch /><button onClick={toggleTheme} className="rounded-xl border border-transparent p-2.5 text-muted transition hover:bg-background hover:text-foreground" aria-label={darkMode ? "Usar tema claro" : "Usar tema escuro"}>{darkMode ? <Sun size={17} /> : <Moon size={17} />}</button><NotificationCenter />{onNewTask && <button onClick={onNewTask} className="app-primary-button ml-1 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition"><Plus size={16} /><span className="hidden sm:inline">Nova tarefa</span></button>}</div>
        </header>
        {children}
      </div>
    </div>
  );
}
