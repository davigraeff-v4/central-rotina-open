import { exchangeGoogleCode } from "@/lib/integrations/google-auth";
import { APP_SESSION_COOKIE, appSessionCookieOptions, createAppSession } from "@/lib/app-auth";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function finish(request: Request, status: string, email?: string) {
  const response = NextResponse.redirect(new URL(`/configuracoes?google=${status}`, request.url));
  response.cookies.delete("google_oauth_state");
  if (email) response.cookies.set(APP_SESSION_COOKIE, createAppSession(email), appSessionCookieOptions);
  return response;
}

export async function GET(request: Request) {
  const cookieStore = await cookies();
  try {
    const query = new URL(request.url).searchParams;
    if (query.get("error")) return finish(request, "denied");

    const code = query.get("code");
    const state = query.get("state");
    const expectedState = cookieStore.get("google_oauth_state")?.value;
    if (!code || !state || !expectedState || state !== expectedState) return finish(request, "invalid_state");

    const connection = await exchangeGoogleCode(code);
    return finish(request, "connected", connection.email);
  } catch {
    return finish(request, "connection_error");
  }
}
