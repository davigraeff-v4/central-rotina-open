import { APP_SESSION_COOKIE, verifyAppSession } from "@/lib/app-auth";
import { NextRequest, NextResponse } from "next/server";

const publicPaths = new Set([
  "/acesso",
  "/api/google/oauth/start",
  "/api/google/oauth/callback",
  "/api/automations/meetings",
  "/api/webhooks/meeting-transcripts",
]);

export function proxy(request: NextRequest) {
  if (publicPaths.has(request.nextUrl.pathname)) return NextResponse.next();
  const session = verifyAppSession(request.cookies.get(APP_SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  const accessUrl = new URL("/acesso", request.url);
  accessUrl.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(accessUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
