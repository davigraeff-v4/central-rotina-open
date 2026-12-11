import { requireApiSession } from "@/lib/api-auth";
import { getGoogleAccessToken } from "@/lib/integrations/google-auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface GmailList {
  messages?: Array<{ id: string; threadId: string }>;
  resultSizeEstimate?: number;
}

interface GmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  internalDate?: string;
  payload?: { headers?: Array<{ name: string; value: string }> };
}

const gmailTimeZone = "America/Sao_Paulo";

function timeZoneOffsetMilliseconds(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second")) - date.getTime();
}

function startOfYesterdayUnixSeconds() {
  const todayParts = new Intl.DateTimeFormat("en-US", {
    timeZone: gmailTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(todayParts.find((part) => part.type === type)?.value);
  const target = new Date(Date.UTC(value("year"), value("month") - 1, value("day") - 1));
  const noonUtc = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate(), 12));
  const offset = timeZoneOffsetMilliseconds(noonUtc, gmailTimeZone);
  return Math.floor((Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate()) - offset) / 1_000);
}

export async function GET() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const accessToken = await getGoogleAccessToken();
  if (!accessToken) return NextResponse.json({ error: "Gmail não conectado." }, { status: 401 });

  const listParams = new URLSearchParams({ q: `is:unread after:${startOfYesterdayUnixSeconds()}`, maxResults: "30" });
  const listResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${listParams}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const list = await listResponse.json() as GmailList;
  if (!listResponse.ok) return NextResponse.json(list, { status: listResponse.status });

  const messages = await Promise.all((list.messages ?? []).map(async ({ id }) => {
    const params = new URLSearchParams({ format: "metadata" });
    ["Subject", "From", "Date"].forEach((header) => params.append("metadataHeaders", header));
    const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    return response.ok ? response.json() as Promise<GmailMessage> : null;
  }));

  return NextResponse.json({ messages: messages.filter(Boolean), resultSizeEstimate: list.resultSizeEstimate ?? 0 });
}

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const accessToken = await getGoogleAccessToken();
  if (!accessToken) return NextResponse.json({ error: "Gmail não conectado." }, { status: 401 });

  const body = await request.json().catch(() => null) as { messageId?: unknown; messageIds?: unknown } | null;
  if (Array.isArray(body?.messageIds)) {
    const messageIds = [...new Set(body.messageIds)];
    if (!messageIds.length || messageIds.length > 1_000 || messageIds.some((id) => typeof id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(id))) {
      return NextResponse.json({ error: "Mensagens inválidas." }, { status: 400 });
    }

    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/batchModify", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ids: messageIds, removeLabelIds: ["UNREAD"] }),
      cache: "no-store",
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: "O Gmail recusou a alteração em lote." } }));
      return NextResponse.json(error, { status: response.status });
    }
    return NextResponse.json({ ok: true, messageIds });
  }

  const messageId = typeof body?.messageId === "string" ? body.messageId : "";
  if (!/^[a-zA-Z0-9_-]+$/.test(messageId)) {
    return NextResponse.json({ error: "Mensagem inválida." }, { status: 400 });
  }

  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ removeLabelIds: ["UNREAD"] }),
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: "O Gmail recusou a alteração." } }));
    return NextResponse.json(error, { status: response.status });
  }
  return NextResponse.json({ ok: true, messageId });
}
