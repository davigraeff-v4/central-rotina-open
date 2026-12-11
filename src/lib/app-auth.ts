import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const APP_SESSION_COOKIE = "central_rotina_session";
const sessionDurationSeconds = 60 * 60 * 24 * 30;

interface AppSession {
  email: string;
  expiresAt: number;
}

function getSessionSecret() {
  const secret = process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret && process.env.NODE_ENV !== "production") return "central-rotina-local-development-session";
  if (!secret) throw new Error("Segredo da sessão não configurado.");
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("base64url");
}

export function createAppSession(email: string) {
  const payload = Buffer.from(JSON.stringify({
    email: email.toLocaleLowerCase("pt-BR"),
    expiresAt: Math.floor(Date.now() / 1000) + sessionDurationSeconds,
  } satisfies AppSession)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyAppSession(token?: string | null): AppSession | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  try {
    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AppSession;
    if (!session.email || session.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
}

export async function getAppSession() {
  const cookieStore = await cookies();
  return verifyAppSession(cookieStore.get(APP_SESSION_COOKIE)?.value);
}

export const appSessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: sessionDurationSeconds,
};
