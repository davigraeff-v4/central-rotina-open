import { requireApiSession } from "@/lib/api-auth";
import { isAppStateKey, readAppState, writeAppState } from "@/lib/app-state-store";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const maximumPayloadBytes = 1_000_000;

export async function GET(_request: Request, context: RouteContext<"/api/state/[key]">) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const { key } = await context.params;
  if (!isAppStateKey(key)) return NextResponse.json({ error: "Estado desconhecido." }, { status: 404 });
  return NextResponse.json(await readAppState(key));
}

export async function PUT(request: Request, context: RouteContext<"/api/state/[key]">) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const { key } = await context.params;
  if (!isAppStateKey(key)) return NextResponse.json({ error: "Estado desconhecido." }, { status: 404 });

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maximumPayloadBytes) {
    return NextResponse.json({ error: "O conteúdo ultrapassa o limite permitido." }, { status: 413 });
  }

  let body: { value?: unknown };
  try {
    body = JSON.parse(raw) as { value?: unknown };
  } catch {
    return NextResponse.json({ error: "Conteúdo inválido." }, { status: 400 });
  }
  if (!("value" in body)) return NextResponse.json({ error: "Valor não informado." }, { status: 400 });

  await writeAppState(key, body.value);
  return NextResponse.json({ ok: true });
}
