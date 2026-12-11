import { requireApiSession } from "@/lib/api-auth";
import { checkEkyteConnection } from "@/lib/integrations/ekyte";
import { getGoogleAccessToken, getGoogleConnectionInfo } from "@/lib/integrations/google-auth";
import { probeGoogleService } from "@/lib/integrations/google";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  const [ekyte, tokenResult, googleConnection] = await Promise.allSettled([
    checkEkyteConnection(),
    getGoogleAccessToken(),
    getGoogleConnectionInfo(),
  ]);
  const accessToken = tokenResult.status === "fulfilled" ? tokenResult.value : null;
  const [calendar, gmail, drive] = await Promise.allSettled([
    probeGoogleService("calendar", accessToken),
    probeGoogleService("gmail", accessToken),
    probeGoogleService("drive", accessToken),
  ]);

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    googleAccount: googleConnection.status === "fulfilled" ? googleConnection.value : { connected: false },
    services: [
      ekyte.status === "fulfilled"
        ? { id: "ekyte", configured: true, connected: ekyte.value, detail: "MCP conectado e autenticado" }
        : { id: "ekyte", configured: Boolean(process.env.EKYTE_MCP_URL), connected: false, detail: "Falha na conexão MCP" },
      ...[calendar, gmail, drive].map((result, index) => {
        const id = (["calendar", "gmail", "drive"] as const)[index];
        return result.status === "fulfilled"
          ? { id, configured: result.value.configured, connected: result.value.authorized, detail: result.value.detail }
          : { id, configured: true, connected: false, detail: "Não foi possível verificar" };
      }),
    ],
  });
}
