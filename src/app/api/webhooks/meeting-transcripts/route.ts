import { createHash, randomUUID } from "node:crypto";
import { meetingWebhookAuthorizationStatus } from "@/lib/meeting-webhook-contract";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const maximumPayloadBytes = 500_000;

function requestIdentifier(request: Request) {
  const supplied = request.headers.get("idempotency-key")?.trim() || request.headers.get("x-request-id")?.trim();
  return supplied && /^[a-zA-Z0-9._:-]{1,200}$/.test(supplied) ? supplied : randomUUID();
}

export function GET() {
  return NextResponse.json({ ok: true, endpoint: "meeting-transcripts", accepts: "POST" });
}

export async function POST(request: Request) {
  const authorization = meetingWebhookAuthorizationStatus(request.headers.get("authorization"));
  if (authorization === "not-configured") {
    return NextResponse.json({ error: "Webhook não configurado.", code: "webhook_not_configured" }, { status: 503 });
  }
  if (authorization !== "authorized") {
    return NextResponse.json({ error: "Acesso não autorizado.", code: "unauthorized" }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumPayloadBytes) {
    return NextResponse.json({ error: "A transcrição ultrapassa o limite permitido.", code: "payload_too_large" }, { status: 413 });
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maximumPayloadBytes) {
    return NextResponse.json({ error: "A transcrição ultrapassa o limite permitido.", code: "payload_too_large" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Conteúdo JSON inválido.", code: "invalid_json" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "O payload deve ser um objeto JSON.", code: "invalid_payload" }, { status: 400 });
  }

  const receivedAt = new Date().toISOString();
  const requestId = requestIdentifier(request);
  const receiptId = createHash("sha256").update(raw).digest("hex").slice(0, 24);
  console.info("Webhook externo recebido.", { requestId, receiptId, receivedAt, payloadBytes: Buffer.byteLength(raw, "utf8") });

  return NextResponse.json({ ok: true, status: "received", requestId, receiptId, receivedAt }, { status: 202 });
}
