import { requireApiSession } from "@/lib/api-auth";
import { runMeetingAutomation } from "@/lib/automations/meeting-automation";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

function cronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret && request.headers.get("authorization") === `Bearer ${secret}`);
}

async function execute(trigger: "cron" | "screen" | "manual", reprocessEmailId?: string) {
  try {
    return NextResponse.json(await runMeetingAutomation(trigger, { reprocessEmailId }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "A automação de reuniões falhou.";
    console.error("Falha na automação de reuniões.", { name: error instanceof Error ? error.name : "UnknownError", message });
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function GET(request: Request) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  return execute("cron");
}

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const body = await request.json().catch(() => ({})) as { trigger?: unknown; reprocessEmailId?: unknown };
  if (body.reprocessEmailId !== undefined && (typeof body.reprocessEmailId !== "string" || !body.reprocessEmailId.trim() || body.reprocessEmailId.length > 200)) {
    return NextResponse.json({ error: "Identificador de reprocessamento inválido." }, { status: 400 });
  }
  const reprocessEmailId = typeof body.reprocessEmailId === "string" && body.reprocessEmailId.length <= 200
    ? body.reprocessEmailId.trim()
    : undefined;
  return execute(body.trigger === "screen" ? "screen" : "manual", reprocessEmailId);
}
