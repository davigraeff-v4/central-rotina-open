"use client";

import { AppShell } from "@/components/app-shell";
import { ArrowUpRight, CalendarDays, Check, Cloud, HardDrive, Mail, RefreshCw, Sparkles } from "lucide-react";
import useSWR from "swr";

interface ServiceStatus {
  id: "ekyte" | "calendar" | "gmail" | "drive";
  configured: boolean;
  connected: boolean;
  detail: string;
}

const serviceInfo = {
  ekyte: { label: "Ekyte", description: "Tarefas, clientes e projetos", icon: Sparkles },
  calendar: { label: "Google Agenda", description: "Reuniões e compromissos", icon: CalendarDays },
  gmail: { label: "Gmail", description: "Mensagens e pendências recebidas", icon: Mail },
  drive: { label: "Google Drive", description: "Documentos e entregáveis", icon: HardDrive },
};

async function fetchStatuses(url: string): Promise<StatusResponse> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Não foi possível verificar as conexões.");
  return response.json() as Promise<StatusResponse>;
}

interface StatusResponse {
  services: ServiceStatus[];
  googleAccount?: { connected: boolean; email?: string; name?: string };
}

const googleMessages: Record<string, { tone: string; text: string }> = {
  connected: { tone: "border-emerald-200 bg-emerald-50 text-emerald-800", text: "Conta Google conectada com sucesso." },
  denied: { tone: "border-amber-200 bg-amber-50 text-amber-800", text: "A autorização do Google foi cancelada." },
  invalid_state: { tone: "border-rose-200 bg-rose-50 text-rose-800", text: "A autorização expirou. Inicie a conexão novamente." },
  configuration_error: { tone: "border-rose-200 bg-rose-50 text-rose-800", text: "As credenciais OAuth ainda não estão configuradas neste ambiente." },
  connection_error: { tone: "border-rose-200 bg-rose-50 text-rose-800", text: "O Google autorizou o acesso, mas não foi possível salvar a conexão." },
};

export function ConnectionsWorkspace({ googleStatus }: { googleStatus?: string }) {
  const { data, isLoading, isValidating, mutate } = useSWR<StatusResponse>("/api/integrations/status", fetchStatuses, { revalidateOnFocus: false });
  const services = data?.services ?? [];
  const googleConnected = services.length > 0 && services.filter((service) => service.id !== "ekyte").every((service) => service.connected);
  const googleMessage = googleStatus ? googleMessages[googleStatus] : undefined;

  return (
    <AppShell>
      <main className="mx-auto max-w-[1000px] px-4 py-8 sm:px-7 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><p className="text-xs font-medium text-accent">Fontes de dados</p><h1 className="mt-2 text-[30px] font-semibold tracking-[-.04em]">Conexões</h1><p className="mt-1 text-sm text-muted">Acompanhe quais sistemas já fornecem dados reais à Central.</p></div>
          <button onClick={() => void mutate()} disabled={isValidating} className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-semibold hover:bg-background disabled:opacity-60"><RefreshCw size={14} className={isValidating ? "animate-spin" : ""} />Verificar conexões</button>
        </div>

        {googleMessage ? <div className={`mb-5 rounded-xl border px-4 py-3 text-xs font-semibold ${googleMessage.tone}`}>{googleMessage.text}</div> : null}

        <section className="grid gap-4 sm:grid-cols-2">
          {(services.length ? services : (["ekyte", "calendar", "gmail", "drive"] as const).map((id) => ({ id, configured: false, connected: false, detail: "Verificando…" }))).map((service) => {
            const info = serviceInfo[service.id];
            const Icon = info.icon;
            return (
              <article key={service.id} className="rounded-2xl border border-line bg-white p-5">
                <div className="flex items-start gap-4"><div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-background text-foreground"><Icon size={20} /></div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{info.label}</h2><StatusBadge service={service} loading={isLoading} /></div><p className="mt-1 text-xs text-muted">{info.description}</p><p className="mt-4 text-[11px] leading-4 text-muted">{service.detail}</p></div></div>
              </article>
            );
          })}
        </section>

        <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center"><div className="flex min-w-0 flex-1 gap-3"><Cloud size={18} className="mt-0.5 shrink-0 text-sky-700" /><div><p className="text-sm font-semibold text-sky-950">{googleConnected ? "Google conectado à Central" : "Autorizar sua conta Google"}</p><p className="mt-1 text-xs leading-5 text-sky-900/70">{googleConnected ? `${data?.googleAccount?.email ?? "Conta autorizada"}. Agenda e Drive são consultados em leitura; no Gmail, a Central também pode marcar mensagens como lidas quando você solicitar.` : "Conecte sua conta para consultar Agenda, Gmail e Drive e concluir mensagens diretamente na Central."}</p></div></div><a href="/api/google/oauth/start" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-800">{googleConnected ? "Reconectar Google" : "Conectar Google"}<ArrowUpRight size={14} /></a></div></div>
      </main>
    </AppShell>
  );
}

function StatusBadge({ service, loading }: { service: ServiceStatus; loading: boolean }) {
  if (loading) return <span className="rounded-full bg-background px-2.5 py-1 text-[9px] font-semibold text-muted">Verificando</span>;
  if (service.connected) return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-semibold text-emerald-700"><Check size={10} />Conectado</span>;
  if (service.configured) return <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-semibold text-amber-700">Limitado</span>;
  return <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[9px] font-semibold text-rose-700">Não configurado</span>;
}
