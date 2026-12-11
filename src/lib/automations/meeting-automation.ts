import "server-only";

import { analyzeMeetingWithGemini } from "@/lib/ai/meeting-analysis";
import { acquireAppLock, mergeAppStateRecord, readAppState, writeAppState } from "@/lib/app-state-store";
import type { GoogleCalendarEvent } from "@/lib/google-data";
import { getGoogleAccessToken } from "@/lib/integrations/google-auth";
import type { MeetingAutomationItem, MeetingAutomationResponse, MeetingAutomationState } from "@/lib/meeting-automation-contract";
import { meetingAutomationRetryItem, meetingAutomationStageItem, safeMeetingAutomationError } from "@/lib/meeting-automation-queue";
import type { MeetingRecord } from "@/lib/meeting-records";
import { formatClientMinutes, formatInternalChecklist, formatMeetingActions, formatMeetingDecisions } from "@/lib/meeting-records";
import { extractMeetingName, findMatchingCalendarEvent, htmlToPlainText, isExcludedMeeting, normalizeMeetingTitle } from "@/lib/meeting-transcripts";

interface GmailMessageReference { id: string; threadId: string; }
interface GmailListResponse { messages?: GmailMessageReference[]; }
interface GmailPart {
  mimeType?: string;
  body?: { data?: string; attachmentId?: string };
  parts?: GmailPart[];
}
interface GmailMessage {
  id: string;
  threadId: string;
  internalDate?: string;
  snippet?: string;
  payload?: GmailPart & { headers?: Array<{ name: string; value: string }> };
}
interface TranscriptEmail {
  id: string;
  subject: string;
  meetingName: string;
  receivedAt: Date;
  body: string;
}

const gmailQuery = 'newer_than:7d {subject:"Anotações:" subject:"Notes:" subject:"Meeting notes:"}';
const minimumTranscriptCharacters = 200;
const maximumTranscriptCharacters = 120_000;
const maximumMessagesPerRun = 3;
const lockDurationMilliseconds = 5 * 60_000;
const terminalStatuses = new Set(["review", "failed", "skipped"]);

function emptyState(): MeetingAutomationState {
  return { items: {} };
}

function parseState(value: unknown): MeetingAutomationState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return emptyState();
  const state = value as Partial<MeetingAutomationState>;
  return { ...state, items: state.items && typeof state.items === "object" ? state.items : {} };
}

function header(message: GmailMessage, name: string) {
  return message.payload?.headers?.find((item) => item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))?.value ?? "";
}

function collectParts(part?: GmailPart): GmailPart[] {
  if (!part) return [];
  return [part, ...(part.parts ?? []).flatMap(collectParts)];
}

function decodeBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

async function partContent(accessToken: string, messageId: string, part: GmailPart) {
  if (part.body?.data) return decodeBase64Url(part.body.data);
  if (!part.body?.attachmentId) return "";
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/attachments/${part.body.attachmentId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) return "";
  const attachment = await response.json() as { data?: string };
  return attachment.data ? decodeBase64Url(attachment.data) : "";
}

async function extractMessageBody(accessToken: string, message: GmailMessage) {
  const parts = collectParts(message.payload);
  const plain = parts.filter((part) => part.mimeType === "text/plain");
  for (const part of plain) {
    const content = (await partContent(accessToken, message.id, part)).trim();
    if (content) return content;
  }
  const html = parts.filter((part) => part.mimeType === "text/html");
  for (const part of html) {
    const content = await partContent(accessToken, message.id, part);
    if (content) return htmlToPlainText(content);
  }
  return message.snippet?.trim() ?? "";
}

function isUsefulTranscript(body: string) {
  if (body.trim().length < minimumTranscriptCharacters) return false;
  const normalized = body.toLocaleLowerCase("pt-BR");
  const failure = ["ocorreu um problema ao gerar as anotações", "there was a problem generating", "unable to generate"]
    .some((phrase) => normalized.includes(phrase));
  return !failure || body.length >= 1_000;
}

function skippedItem(email: TranscriptEmail, current: MeetingAutomationItem | undefined, error: string): MeetingAutomationItem {
  return {
    ...meetingAutomationStageItem(email, current, "skipped"),
    attempts: Math.max(1, current?.attempts ?? 0),
    error,
  };
}

function shouldProcess(state: MeetingAutomationState, emailId: string) {
  const current = state.items[emailId];
  if (!current) return true;
  if (terminalStatuses.has(current.status)) return false;
  return !current.nextAttemptAt || new Date(current.nextAttemptAt).getTime() <= Date.now();
}

function pruneItems(items: Record<string, MeetingAutomationItem>) {
  return Object.fromEntries(Object.entries(items)
    .sort(([, left], [, right]) => right.lastAttemptAt.localeCompare(left.lastAttemptAt))
    .slice(0, 200));
}

async function fetchTranscriptEmails(accessToken: string, state: MeetingAutomationState, reprocessEmailId?: string) {
  let pending: GmailMessageReference[];
  if (reprocessEmailId) {
    pending = [{ id: reprocessEmailId, threadId: "" }];
  } else {
    const params = new URLSearchParams({ q: gmailQuery, maxResults: "50" });
    const listResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!listResponse.ok) throw new Error(`O Gmail respondeu com status ${listResponse.status}.`);
    const list = await listResponse.json() as GmailListResponse;
    pending = (list.messages ?? []).filter((message) => shouldProcess(state, message.id)).slice(0, 12);
  }

  const messages = await Promise.all(pending.map(async ({ id }) => {
    const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    return response.ok ? response.json() as Promise<GmailMessage> : null;
  }));

  const emails: TranscriptEmail[] = [];
  for (const message of messages) {
    if (!message) continue;
    const subject = header(message, "Subject");
    const meetingName = extractMeetingName(subject);
    if (!meetingName) continue;
    const receivedAt = message.internalDate ? new Date(Number(message.internalDate)) : new Date();
    emails.push({ id: message.id, subject, meetingName, receivedAt, body: await extractMessageBody(accessToken, message) });
  }
  return emails;
}

function deduplicateEmails(emails: TranscriptEmail[]) {
  const best = new Map<string, TranscriptEmail>();
  const duplicates: TranscriptEmail[] = [];
  for (const email of emails) {
    const date = email.receivedAt.toISOString().slice(0, 10);
    const key = `${normalizeMeetingTitle(email.meetingName)}:${date}`;
    const current = best.get(key);
    if (!current) best.set(key, email);
    else if (email.body.length > current.body.length) {
      duplicates.push(current);
      best.set(key, email);
    } else duplicates.push(email);
  }
  return { emails: [...best.values()], duplicates };
}

async function fetchCalendarEvents(accessToken: string, emails: TranscriptEmail[]) {
  if (!emails.length) return [];
  const timestamps = emails.map((email) => email.receivedAt.getTime());
  const start = new Date(Math.min(...timestamps) - 3 * 86_400_000);
  const end = new Date(Math.max(...timestamps) + 2 * 86_400_000);
  const params = new URLSearchParams({
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "250",
    showDeleted: "false",
  });
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`A Agenda respondeu com status ${response.status}.`);
  const data = await response.json() as { items?: GoogleCalendarEvent[] };
  return data.items ?? [];
}

function existingRecords(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, MeetingRecord> : {};
}

function hasMeaningfulRecord(record?: MeetingRecord) {
  return Boolean(record && (record.notes.trim() || record.decisions.trim() || record.actions.trim()));
}

function providerStatus(error: unknown) {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  return typeof (error as { status?: unknown }).status === "number" ? (error as { status: number }).status : undefined;
}

function isRateLimitError(error: unknown) {
  if (providerStatus(error) === 429) return true;
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  if (candidate.code === 429 || candidate.code === "429") return true;
  const message = typeof candidate.message === "string" ? candidate.message.toLocaleLowerCase("en-US") : "";
  return message.includes("429") || message.includes("resource_exhausted") || message.includes("rate limit");
}

function logAutomation(stage: string, item: MeetingAutomationItem) {
  console.info("Automação de reuniões.", {
    stage,
    emailId: item.emailId,
    status: item.status,
    attempts: item.attempts,
    eventId: item.eventId,
    error: item.errorDetail,
  });
}

async function persistAutomationState(state: MeetingAutomationState) {
  state.items = pruneItems(state.items);
  await writeAppState("meeting-automation", state);
}

export async function runMeetingAutomation(
  trigger: "cron" | "screen" | "manual",
  options: { reprocessEmailId?: string } = {},
): Promise<MeetingAutomationResponse> {
  const release = await acquireAppLock("meeting-transcription-automation", lockDurationMilliseconds);
  const storedState = parseState((await readAppState("meeting-automation")).value);
  if (!release) return { ok: true, state: storedState, summary: { found: 0, processed: 0, skipped: 0, retry: 0, busy: true } };

  try {
    const state: MeetingAutomationState = { ...storedState, items: { ...storedState.items }, lastRunAt: new Date().toISOString(), lastTrigger: trigger };
    const reprocessEmailId = options.reprocessEmailId?.trim();
    if (reprocessEmailId && !state.items[reprocessEmailId]) throw new Error("O item solicitado não existe mais na fila.");
    if (state.backoffUntil && new Date(state.backoffUntil).getTime() > Date.now()) {
      const summary = { found: 0, processed: 0, skipped: 0, retry: 0, backoff: true };
      state.lastSummary = summary;
      await persistAutomationState(state);
      return { ok: true, state, summary };
    }
    delete state.backoffUntil;

    const accessToken = await getGoogleAccessToken();
    if (!accessToken) throw new Error("Google não conectado ou autorização expirada.");
    const fetched = await fetchTranscriptEmails(accessToken, state, reprocessEmailId);
    fetched.forEach((email) => {
      state.items[email.id] = meetingAutomationStageItem(email, reprocessEmailId === email.id ? undefined : state.items[email.id], "collected");
      logAutomation("gmail-collected", state.items[email.id]);
    });
    await persistAutomationState(state);
    const { emails, duplicates } = deduplicateEmails(fetched);
    duplicates.forEach((email) => {
      state.items[email.id] = skippedItem(email, state.items[email.id], "Outra transcrição mais completa da mesma reunião foi utilizada.");
      logAutomation("duplicate-skipped", state.items[email.id]);
    });
    const candidates = emails.slice(0, maximumMessagesPerRun);
    const events = await fetchCalendarEvents(accessToken, candidates);
    const records = existingRecords((await readAppState("meeting-records")).value);
    let processed = 0;
    let skipped = duplicates.length;
    let retry = 0;
    let failed = 0;

    for (const email of candidates) {
      if (isExcludedMeeting(email.meetingName)) {
        state.items[email.id] = skippedItem(email, state.items[email.id], "Reunião excluída pelos filtros operacionais.");
        logAutomation("filter-skipped", state.items[email.id]);
        skipped += 1;
        await persistAutomationState(state);
        continue;
      }
      if (!isUsefulTranscript(email.body)) {
        state.items[email.id] = skippedItem(email, state.items[email.id], "O e-mail não contém uma transcrição útil.");
        logAutomation("transcript-skipped", state.items[email.id]);
        skipped += 1;
        await persistAutomationState(state);
        continue;
      }

      state.items[email.id] = meetingAutomationStageItem(email, state.items[email.id], "matching");
      logAutomation("calendar-matching", state.items[email.id]);
      await persistAutomationState(state);
      const event = findMatchingCalendarEvent(email.meetingName, email.receivedAt, events);
      if (!event) {
        state.items[email.id] = meetingAutomationRetryItem(email, state.items[email.id], "Nenhuma reunião correspondente foi encontrada na Agenda.", undefined, 6 * 60);
        logAutomation("calendar-no-match", state.items[email.id]);
        if (state.items[email.id].status === "retry") retry += 1;
        else failed += 1;
        await persistAutomationState(state);
        continue;
      }
      const existingRecord = records[event.id];
      const allowReanalysis = reprocessEmailId === email.id && Boolean(existingRecord?.ai && !existingRecord.processed);
      if (hasMeaningfulRecord(existingRecord) && !allowReanalysis) {
        state.items[email.id] = { ...skippedItem(email, state.items[email.id], "A reunião já possui um registro e não foi sobrescrita."), eventId: event.id };
        logAutomation("existing-record-skipped", state.items[email.id]);
        skipped += 1;
        await persistAutomationState(state);
        continue;
      }

      try {
        state.items[email.id] = { ...meetingAutomationStageItem(email, state.items[email.id], "analyzing"), eventId: event.id };
        logAutomation("gemini-analyzing", state.items[email.id]);
        await persistAutomationState(state);
        const analyzed = await analyzeMeetingWithGemini({
          title: event.summary ?? email.meetingName,
          description: event.description ?? "",
          start: event.start.dateTime ?? event.start.date ?? email.receivedAt.toISOString(),
          attendees: event.attendees?.map((attendee) => attendee.displayName || attendee.email).filter((attendee): attendee is string => Boolean(attendee)) ?? [],
          transcript: email.body.slice(0, maximumTranscriptCharacters),
        });
        const importedAt = new Date().toISOString();
        const record: MeetingRecord = {
          notes: analyzed.analysis.summary,
          decisions: formatMeetingDecisions(analyzed.analysis.decisions),
          actions: formatMeetingActions(analyzed.analysis.actions),
          clientMinutes: formatClientMinutes(analyzed.analysis),
          internalChecklist: formatInternalChecklist(analyzed.analysis.actions),
          structuredActions: analyzed.analysis.actions,
          processed: false,
          updatedAt: importedAt,
          sourceText: "",
          ai: analyzed.meta,
          automation: { gmailMessageId: email.id, subject: email.subject, importedAt },
        };
        await mergeAppStateRecord("meeting-records", event.id, record);
        records[event.id] = record;
        state.items[email.id] = {
          emailId: email.id,
          subject: email.subject,
          meetingName: email.meetingName,
          status: "review",
          attempts: (state.items[email.id]?.attempts ?? 0) + 1,
          lastAttemptAt: importedAt,
          eventId: event.id,
        };
        logAutomation("review-created", state.items[email.id]);
        processed += 1;
      } catch (error) {
        const rateLimited = isRateLimitError(error);
        const message = rateLimited ? "O Gemini atingiu o limite temporário." : "O Gemini não concluiu a análise.";
        const detail = safeMeetingAutomationError(error);
        state.items[email.id] = meetingAutomationRetryItem(email, state.items[email.id], message, detail, rateLimited ? 60 : 30);
        logAutomation("gemini-failed", state.items[email.id]);
        if (state.items[email.id].status === "retry") retry += 1;
        else failed += 1;
        if (rateLimited) {
          state.backoffUntil = new Date(Date.now() + 60 * 60_000).toISOString();
          break;
        }
      } finally {
        await persistAutomationState(state);
      }
    }

    const summary = { found: fetched.length, processed, skipped, retry, failed };
    state.lastCompletedAt = new Date().toISOString();
    state.lastSummary = summary;
    await persistAutomationState(state);
    return { ok: true, state, summary };
  } finally {
    await release();
  }
}
