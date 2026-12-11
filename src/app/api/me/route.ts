import { getAppSession } from "@/lib/app-auth";
import { getGoogleConnectionInfo } from "@/lib/integrations/google-auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAppSession();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  const google = await getGoogleConnectionInfo().catch(() => null);
  const name = google?.name?.trim() || session.email.split("@")[0];
  return NextResponse.json({ email: session.email, name });
}
