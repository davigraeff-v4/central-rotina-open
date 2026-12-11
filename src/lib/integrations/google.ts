export type GoogleService = "calendar" | "gmail" | "drive";

interface GoogleProbe {
  service: GoogleService;
  configured: boolean;
  authorized: boolean;
  detail: string;
}

const probes: Record<GoogleService, { env: string; url: string }> = {
  calendar: {
    env: "GOOGLE_CALENDAR_API_KEY",
    url: "https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=1",
  },
  gmail: {
    env: "GOOGLE_GMAIL_API_KEY",
    url: "https://gmail.googleapis.com/gmail/v1/users/me/profile",
  },
  drive: {
    env: "GOOGLE_DRIVE_API_KEY",
    url: "https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id%2Cname)",
  },
};

export async function probeGoogleService(service: GoogleService, accessToken?: string | null): Promise<GoogleProbe> {
  const probe = probes[service];
  const apiKey = process.env[probe.env];
  if (!apiKey && !accessToken) {
    return { service, configured: false, authorized: false, detail: "Chave não configurada" };
  }

  try {
    const separator = probe.url.includes("?") ? "&" : "?";
    const url = accessToken ? probe.url : `${probe.url}${separator}key=${encodeURIComponent(apiKey!)}`;
    const response = await fetch(url, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) {
      return { service, configured: true, authorized: true, detail: accessToken ? "OAuth conectado" : "Acesso confirmado" };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        service,
        configured: true,
        authorized: false,
        detail: "Chave reconhecida; dados privados aguardam OAuth",
      };
    }

    return {
      service,
      configured: true,
      authorized: false,
      detail: `Google respondeu com status ${response.status}`,
    };
  } catch {
    return { service, configured: true, authorized: false, detail: "Não foi possível consultar o Google" };
  }
}
