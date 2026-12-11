import { requireApiSession } from "@/lib/api-auth";
import { getGoogleAccessToken } from "@/lib/integrations/google-auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const accessToken = await getGoogleAccessToken();
  if (!accessToken) return NextResponse.json({ error: "Google Agenda não conectado." }, { status: 401 });

  const query = new URL(request.url).searchParams;
  const start = query.get("start") ? new Date(query.get("start")!) : new Date();
  if (!query.get("start")) start.setHours(0, 0, 0, 0);
  const end = query.get("end") ? new Date(query.get("end")!) : new Date(start);
  if (!query.get("end")) end.setDate(end.getDate() + 7);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
    return NextResponse.json({ error: "Período da agenda inválido." }, { status: 400 });
  }
  const params = new URLSearchParams({
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "100",
    showDeleted: "false",
  });
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const data = await response.json();
  return NextResponse.json(data, { status: response.status });
}
