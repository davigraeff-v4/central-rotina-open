"use client";

import { AppShell } from "@/components/app-shell";
import type { GmailMessage, GmailResponse } from "@/lib/google-data";
import { fetchJson, gmailHeader } from "@/lib/google-data";
import { ArrowUpRight, Check, Mail, MailCheck, RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";

export function InboxWorkspace() {
  const { data, error, isLoading, isValidating, mutate } = useSWR<GmailResponse>("/api/google/gmail", fetchJson, { revalidateOnFocus: false });
  const [search, setSearch] = useState("");
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState("");
  const messages = useMemo(() => data?.messages ?? [], [data?.messages]);
  const filtered = useMemo(() => messages.filter((message) => {
    const text = `${gmailHeader(message, "Subject")} ${gmailHeader(message, "From")} ${message.snippet ?? ""}`.toLocaleLowerCase("pt-BR");
    return text.includes(search.toLocaleLowerCase("pt-BR"));
  }), [messages, search]);

  const markAsRead = async (messageId: string) => {
    setActionError("");
    setPendingIds((current) => new Set(current).add(messageId));
    try {
      const response = await fetch("/api/google/gmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId }),
      });
      const result = await response.json() as { error?: string | { message?: string } };
      if (!response.ok) {
        const detail = typeof result.error === "string" ? result.error : result.error?.message;
        throw new Error(detail ?? "Não foi possível marcar a mensagem como lida.");
      }
      await mutate((current) => current ? { ...current, messages: current.messages?.filter((message) => message.id !== messageId) } : current, { revalidate: false });
    } catch (markError) {
      setActionError(markError instanceof Error ? markError.message : "Não foi possível atualizar o Gmail.");
    } finally {
      setPendingIds((current) => { const next = new Set(current); next.delete(messageId); return next; });
    }
  };

  const markAllAsRead = async () => {
    const messageIds = messages.map((message) => message.id);
    if (!messageIds.length) return;

    setActionError("");
    setMarkingAll(true);
    setPendingIds((current) => new Set([...current, ...messageIds]));
    try {
      const response = await fetch("/api/google/gmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageIds }),
      });
      const result = await response.json() as { error?: string | { message?: string } };
      if (!response.ok) {
        const detail = typeof result.error === "string" ? result.error : result.error?.message;
        throw new Error(detail ?? "Não foi possível marcar todas as mensagens como lidas.");
      }
      await mutate((current) => current ? { ...current, messages: current.messages?.filter((message) => !messageIds.includes(message.id)) } : current, { revalidate: false });
    } catch (markError) {
      setActionError(markError instanceof Error ? markError.message : "Não foi possível atualizar o Gmail.");
    } finally {
      setMarkingAll(false);
      setPendingIds((current) => {
        const next = new Set(current);
        messageIds.forEach((messageId) => next.delete(messageId));
        return next;
      });
    }
  };

  return (
    <AppShell>
      <main className="mx-auto max-w-[1080px] px-4 py-8 sm:px-7 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="flex items-center gap-2 text-xs font-medium text-emerald-700"><span className="size-2 rounded-full bg-emerald-500" />Gmail conectado</div><h1 className="mt-2 text-[30px] font-semibold tracking-[-.04em]">Caixa de entrada</h1><p className="mt-1 text-sm text-muted">Somente e-mails não lidos de hoje e de ontem. Ao concluir, a mensagem também fica lida no Gmail.</p></div><button onClick={() => void mutate()} disabled={isValidating} className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-semibold hover:bg-background disabled:opacity-60"><RefreshCw size={14} className={isValidating ? "animate-spin" : ""} />Atualizar Gmail</button></div>

        {actionError ? <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">{actionError}</div> : null}
        <section className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className="border-b border-line p-4 sm:p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-semibold">Mensagens para revisar</h2><p className="mt-0.5 text-[11px] text-muted">{messages.length} e-mails não lidos desde ontem</p></div><div className="flex flex-col gap-2 sm:flex-row"><button onClick={() => void markAllAsRead()} disabled={!messages.length || markingAll || isLoading} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"><MailCheck size={14} />{markingAll ? "Atualizando todos..." : "Marcar todos como lidos"}</button><label className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-background px-3 sm:w-80"><Search size={14} className="text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar assunto ou remetente" className="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none" /></label></div></div></div>

          {error ? <div className="p-8 text-center"><p className="text-sm font-semibold text-rose-700">Não foi possível carregar o Gmail</p><p className="mt-1 text-xs text-muted">{error instanceof Error ? error.message : "Tente novamente."}</p></div> : isLoading ? <LoadingEmails /> : filtered.length ? filtered.map((message) => <EmailRow key={message.id} message={message} pending={pendingIds.has(message.id)} onMarkAsRead={markAsRead} />) : <div className="py-20 text-center"><div className="mx-auto grid size-11 place-items-center rounded-full bg-emerald-50 text-emerald-600"><Check size={20} /></div><p className="mt-4 text-sm font-medium">Caixa de entrada em dia</p><p className="mt-1 text-xs text-muted">Nenhum e-mail não lido neste filtro.</p></div>}
        </section>
      </main>
    </AppShell>
  );
}

function EmailRow({ message, pending, onMarkAsRead }: { message: GmailMessage; pending: boolean; onMarkAsRead: (id: string) => Promise<void> }) {
  const subject = gmailHeader(message, "Subject") || "Sem assunto";
  const from = gmailHeader(message, "From") || "Remetente não identificado";
  const dateValue = Number(message.internalDate);
  return <article className={`group flex flex-col gap-4 border-b border-line p-5 last:border-0 sm:flex-row sm:items-center ${pending ? "opacity-60" : "hover:bg-[#fafaff]"}`}><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Mail size={18} /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-medium">{subject}</h3><span className="rounded-md bg-sky-50 px-2 py-0.5 text-[9px] font-semibold text-sky-700">Não lido</span></div><p className="mt-1 text-[10px] font-medium text-[#7b808b]">{from}</p><p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted">{message.snippet ?? "Sem prévia disponível."}</p><p className="mt-2 text-[10px] text-[#a0a4ad]">{Number.isFinite(dateValue) ? new Date(dateValue).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : gmailHeader(message, "Date")}</p></div><div className="flex shrink-0 items-center gap-2"><button disabled={pending} onClick={() => void onMarkAsRead(message.id)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-wait"><MailCheck size={14} />{pending ? "Atualizando..." : "Marcar como lido"}</button><a href={`https://mail.google.com/mail/u/0/#all/${message.id}`} target="_blank" rel="noreferrer" title="Abrir no Gmail" className="rounded-lg p-2 text-muted hover:bg-background hover:text-accent"><ArrowUpRight size={16} /></a></div></article>;
}

function LoadingEmails() { return <div>{Array.from({ length: 6 }).map((_, index) => <div key={index} className="flex gap-4 border-b border-line p-5"><div className="size-10 animate-pulse rounded-xl bg-background" /><div className="flex-1"><div className="h-3 w-2/3 animate-pulse rounded bg-background" /><div className="mt-3 h-2 w-full animate-pulse rounded bg-background" /></div></div>)}</div>; }
