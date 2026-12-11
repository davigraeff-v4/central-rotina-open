import { readFile } from "node:fs/promises";
import { readGoogleTokens, writeGoogleTokens, type GoogleTokens } from "@/lib/integrations/google-token-store";

interface GoogleClientFile {
  web?: {
    client_id?: string;
    client_secret?: string;
    auth_uri?: string;
    token_uri?: string;
    redirect_uris?: string[];
  };
}

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/drive.metadata.readonly",
];

/**
 * Contas Google autorizadas a entrar. Em produção ALLOWED_GOOGLE_EMAILS é obrigatória:
 * sem ela, qualquer pessoa que chegasse primeiro à URL pública "tomaria" a instância.
 * Em desenvolvimento, sem a variável, a primeira conta que entrar fica vinculada.
 */
export function getAllowedGoogleEmails() {
  return (process.env.ALLOWED_GOOGLE_EMAILS ?? "")
    .split(/[,\s]+/)
    .map((email) => email.trim().toLocaleLowerCase("pt-BR"))
    .filter(Boolean);
}

export function assertGoogleEmailAllowed(email: string, linkedEmail?: string) {
  const normalized = email.toLocaleLowerCase("pt-BR");
  const allowed = getAllowedGoogleEmails();
  if (allowed.length) {
    if (!allowed.includes(normalized)) throw new Error("Esta conta Google não está autorizada a acessar a Central.");
    return;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Defina ALLOWED_GOOGLE_EMAILS para liberar o acesso à Central.");
  }
  if (linkedEmail && linkedEmail.toLocaleLowerCase("pt-BR") !== normalized) {
    throw new Error("Esta conta Google não está autorizada a acessar a Central.");
  }
}

export async function getGoogleOAuthConfig() {
  const environmentClientId = process.env.GOOGLE_CLIENT_ID;
  const environmentClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (environmentClientId || environmentClientSecret) {
    if (!environmentClientId || !environmentClientSecret) {
      throw new Error("Credenciais OAuth do Google incompletas.");
    }
    return {
      clientId: environmentClientId,
      clientSecret: environmentClientSecret,
      authUri: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUri: "https://oauth2.googleapis.com/token",
      redirectUri: process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:3000/api/google/oauth/callback",
    };
  }

  const filePath = process.env.GOOGLE_OAUTH_CLIENT_FILE;
  if (!filePath) throw new Error("Credenciais OAuth do Google não configuradas.");

  const raw = await readFile(filePath, "utf8");
  const data = JSON.parse(raw) as GoogleClientFile;
  const client = data.web;
  if (!client?.client_id || !client.client_secret) throw new Error("Cliente OAuth do Google inválido.");

  return {
    clientId: client.client_id,
    clientSecret: client.client_secret,
    authUri: client.auth_uri ?? "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUri: client.token_uri ?? "https://oauth2.googleapis.com/token",
    redirectUri: process.env.GOOGLE_REDIRECT_URI ?? client.redirect_uris?.[0] ?? "http://localhost:3000/api/google/oauth/callback",
  };
}

export async function exchangeGoogleCode(code: string) {
  const config = await getGoogleOAuthConfig();
  const response = await fetch(config.tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  const token = (await response.json()) as GoogleTokenResponse;
  if (!response.ok || !token.access_token) {
    throw new Error(token.error_description ?? token.error ?? "O Google não concluiu a autorização.");
  }

  const existing = await readGoogleTokens();
  const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
    cache: "no-store",
  });
  const profile: { email?: string; name?: string } = profileResponse.ok
    ? await profileResponse.json() as { email?: string; name?: string }
    : {};

  if (!profile.email) throw new Error("A conta Google não informou um e-mail.");
  assertGoogleEmailAllowed(profile.email, existing?.email);

  const stored: GoogleTokens = {
    access_token: token.access_token,
    refresh_token: token.refresh_token ?? existing?.refresh_token,
    expires_at: Date.now() + (token.expires_in ?? 3_600) * 1_000,
    scope: token.scope,
    token_type: token.token_type,
    email: profile.email,
    name: profile.name,
  };
  await writeGoogleTokens(stored);
  return { email: stored.email, name: stored.name };
}

export async function getGoogleAccessToken() {
  const stored = await readGoogleTokens();
  if (!stored) return null;
  if (stored.expires_at > Date.now() + 60_000) return stored.access_token;
  if (!stored.refresh_token) return null;

  const config = await getGoogleOAuthConfig();
  const response = await fetch(config.tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: stored.refresh_token,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const refreshed = (await response.json()) as GoogleTokenResponse;
  if (!response.ok || !refreshed.access_token) return null;

  await writeGoogleTokens({
    ...stored,
    access_token: refreshed.access_token,
    expires_at: Date.now() + (refreshed.expires_in ?? 3_600) * 1_000,
    scope: refreshed.scope ?? stored.scope,
    token_type: refreshed.token_type ?? stored.token_type,
  });
  return refreshed.access_token;
}

export async function getGoogleConnectionInfo() {
  const stored = await readGoogleTokens();
  return { connected: Boolean(stored?.refresh_token || stored?.access_token), email: stored?.email, name: stored?.name };
}
