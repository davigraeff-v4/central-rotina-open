import { requireApiSession } from "@/lib/api-auth";
import { getGoogleAccessToken } from "@/lib/integrations/google-auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const accessToken = await getGoogleAccessToken();
  if (!accessToken) return NextResponse.json({ error: "Google Drive não conectado." }, { status: 401 });

  const params = new URLSearchParams({
    pageSize: "30",
    orderBy: "modifiedTime desc",
    fields: "files(id,name,mimeType,modifiedTime,webViewLink,owners(displayName,emailAddress))",
    q: "trashed = false",
  });
  const response = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const data = await response.json();
  return NextResponse.json(data, { status: response.status });
}
