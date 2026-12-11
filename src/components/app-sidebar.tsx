"use client";

import {
  BarChart3,
  CalendarDays,
  CheckSquare2,
  Inbox,
  LayoutDashboard,
  Repeat2,
  Settings2,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { GmailResponse } from "@/lib/google-data";
import { fetchJson } from "@/lib/google-data";
import { useCurrentUser } from "@/lib/use-current-user";
import useSWR from "swr";

interface AppSidebarProps {
  open: boolean;
  onClose: () => void;
}

const mainItems = [
  { label: "Hoje", icon: LayoutDashboard, href: "/" },
  { label: "Minhas tarefas", icon: CheckSquare2, href: "/tarefas" },
  { label: "Agenda", icon: CalendarDays, href: "/agenda" },
  { label: "Caixa de entrada", icon: Inbox, href: "/entrada" },
  { label: "Rotinas", icon: Repeat2, href: "/rotinas" },
];

const workItems = [
  { label: "Ekyte", icon: Sparkles, href: "/ekyte" },
  { label: "Coordenação", icon: UsersRound, href: "/coordenacao" },
  { label: "Relatórios", icon: BarChart3, href: "/relatorios" },
];

export function AppSidebar({ open, onClose }: AppSidebarProps) {
  const pathname = usePathname();
  const { data: gmailData } = useSWR<GmailResponse>("/api/google/gmail", fetchJson, { revalidateOnFocus: false });
  const gmailBadge = gmailData?.messages?.length;
  const user = useCurrentUser();
  return (
    <>
      {open && <button className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} aria-label="Fechar menu" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col border-r border-line bg-sidebar text-foreground transition-transform duration-300 lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-24 items-center justify-between border-b border-line/70 px-5">
          <div>
            <p className="text-lg font-semibold tracking-tight">Central Rotina</p>
            <p className="mt-0.5 text-[10px] font-medium tracking-wide text-muted">Rotina & coordenação</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-muted hover:bg-background lg:hidden" aria-label="Fechar menu"><X size={18} /></button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-muted">Meu espaço</p>
          <div className="space-y-1">{mainItems.map((item) => <NavItem key={item.label} {...item} badge={item.href === "/entrada" ? gmailBadge : undefined} active={pathname === item.href} onNavigate={onClose} />)}</div>
          <p className="mb-2 mt-8 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-muted">Trabalho</p>
          <div className="space-y-1">{workItems.map((item) => <NavItem key={item.label} {...item} active={pathname === item.href || pathname.startsWith(`${item.href}/`)} onNavigate={onClose} />)}</div>
        </nav>

        <div className="m-3 rounded-2xl bg-background/70 p-3">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">{(user.name || "?").slice(0, 2).toUpperCase()}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user.name || "Carregando…"}</p><p className="truncate text-[11px] text-muted">{user.email}</p></div>
            <Link href="/configuracoes" aria-label="Abrir conexões" className={`rounded-lg p-2 transition hover:bg-card ${pathname === "/configuracoes" ? "bg-card text-accent" : "text-muted"}`}><Settings2 size={16} /></Link>
          </div>
        </div>
      </aside>
    </>
  );
}

interface NavItemProps { label: string; icon: typeof LayoutDashboard; href: string; active?: boolean; badge?: number; onNavigate?: () => void; }
function NavItem({ label, icon: Icon, href, active, badge, onNavigate }: NavItemProps) {
  return (
    <Link href={href} onNavigate={onNavigate} aria-current={active ? "page" : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13px] transition ${active ? "bg-accent-soft font-semibold text-accent" : "text-muted hover:bg-background hover:text-foreground"}`}>
      <Icon size={17} strokeWidth={active ? 2.3 : 1.8} /><span className="flex-1">{label}</span>
      {badge ? <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-white">{badge}</span> : null}
    </Link>
  );
}
