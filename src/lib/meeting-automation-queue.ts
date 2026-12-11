import type {
  MeetingAutomationErrorDetail,
  MeetingAutomationItem,
  MeetingAutomationItemStatus,
} from "@/lib/meeting-automation-contract";

export interface MeetingQueueEmail {
  id: string;
  subject: string;
  meetingName: string;
}

const maximumAttempts = 3;

function cleanText(value: unknown, maximum: number) {
  if (typeof value !== "string") return "";
  return value
    .replace(/authorization\s*[:=]\s*(?:bearer\s+)?\S+/gi, "authorization=[redacted]")
    .replace(/(api[_ -]?key|token|authorization)\s*[:=]\s*\S+/gi, "$1=[redacted]")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, maximum);
}

export function safeMeetingAutomationError(error: unknown): MeetingAutomationErrorDetail {
  if (!error || typeof error !== "object") {
    return { name: "UnknownError", message: cleanText(String(error || "Erro desconhecido."), 500) };
  }
  const candidate = error as { name?: unknown; message?: unknown; status?: unknown; code?: unknown };
  const status = typeof candidate.status === "number" ? candidate.status : undefined;
  const code = typeof candidate.code === "string" || typeof candidate.code === "number"
    ? cleanText(String(candidate.code), 100)
    : undefined;
  return {
    name: cleanText(candidate.name, 100) || "UnknownError",
    message: cleanText(candidate.message, 500) || "Erro sem mensagem.",
    ...(status === undefined ? {} : { status }),
    ...(code ? { code } : {}),
  };
}

export function meetingAutomationStageItem(
  email: MeetingQueueEmail,
  current: MeetingAutomationItem | undefined,
  status: Exclude<MeetingAutomationItemStatus, "retry" | "failed">,
  now = new Date(),
): MeetingAutomationItem {
  return {
    emailId: email.id,
    subject: email.subject,
    meetingName: email.meetingName,
    status,
    attempts: current?.attempts ?? 0,
    lastAttemptAt: now.toISOString(),
    eventId: current?.eventId,
  };
}

export function meetingAutomationRetryItem(
  email: MeetingQueueEmail,
  current: MeetingAutomationItem | undefined,
  error: string,
  errorDetail: MeetingAutomationErrorDetail | undefined,
  delayMinutes: number,
  now = new Date(),
): MeetingAutomationItem {
  const attempts = (current?.attempts ?? 0) + 1;
  const failed = attempts >= maximumAttempts;
  return {
    emailId: email.id,
    subject: email.subject,
    meetingName: email.meetingName,
    status: failed ? "failed" : "retry",
    attempts,
    lastAttemptAt: now.toISOString(),
    nextAttemptAt: failed ? undefined : new Date(now.getTime() + delayMinutes * 60_000).toISOString(),
    eventId: current?.eventId,
    error: failed ? `${error} Limite de tentativas atingido.` : error,
    errorDetail,
  };
}
