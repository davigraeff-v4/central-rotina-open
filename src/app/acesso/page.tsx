import { ArrowRight, LockKeyhole } from "lucide-react";

export default function AccessPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5">
      <section className="w-full max-w-md rounded-3xl border border-line bg-white p-8 text-center shadow-[0_24px_70px_rgba(19,24,35,.08)]">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent"><LockKeyhole size={24} /></div>
        <p className="mt-6 text-[10px] font-semibold uppercase tracking-[.18em] text-accent">Central privada</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Acesse com sua conta Google</h1>
        <p className="mt-3 text-sm leading-6 text-muted">A Central aceita somente as contas Google liberadas por quem instalou o projeto (ALLOWED_GOOGLE_EMAILS). Não existe cadastro de usuários.</p>
        <a href="/api/google/oauth/start" className="app-primary-button mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold">Continuar com Google <ArrowRight size={15} /></a>
      </section>
    </main>
  );
}
