import type { GoogleCalendarEvent } from "@/lib/google-data";

// Eventos pessoais ou internos que não são reuniões com cliente. Para acrescentar os seus,
// defina MEETING_EXCLUDED_KEYWORDS (lista separada por vírgulas) no ambiente.
const defaultExcludedKeywords = [
  "almoço", "almoco", "café", "cafe", "daily", "debriefing", "estudo",
  "agenda", "dormir", "onboarding interno",
];

function excludedKeywords() {
  const extra = (process.env.MEETING_EXCLUDED_KEYWORDS ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  return [...defaultExcludedKeywords, ...extra];
}

export function extractMeetingName(subject: string) {
  const quoted = subject.match(/Anota(?:ç|c)(?:õ|o)es:\s*[“"]([^”"]+)[”"]/i);
  if (quoted?.[1]) return quoted[1].trim();

  const portuguese = subject.match(/Anota(?:ç|c)(?:õ|o)es:\s*(.+?)(?:\s+em\s|\s+-\s|$)/i);
  if (portuguese?.[1]) return portuguese[1].trim();

  const english = subject.match(/(?:Notes|Meeting notes?):\s*[“"]?(.+?)[”"]?(?:\s+on\s|\s+-\s|$)/i);
  return english?.[1]?.trim() || null;
}

export function normalizeMeetingTitle(value: string) {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isExcludedMeeting(value: string) {
  const normalized = normalizeMeetingTitle(value);
  return excludedKeywords().some((keyword) => normalized.includes(normalizeMeetingTitle(keyword)));
}

function eventDate(event: GoogleCalendarEvent) {
  const raw = event.start.dateTime ?? event.start.date;
  return raw ? new Date(raw) : null;
}

export function meetingEventScore(meetingName: string, referenceDate: Date, event: GoogleCalendarEvent) {
  const expected = normalizeMeetingTitle(meetingName);
  const candidate = normalizeMeetingTitle(event.summary ?? "");
  if (!expected || !candidate) return 0;

  let titleScore = 0;
  if (expected === candidate) titleScore = 80;
  else if (candidate.includes(expected) || expected.includes(candidate)) titleScore = 65;
  else {
    const expectedTokens = new Set(expected.split(" ").filter((token) => token.length > 1));
    const candidateTokens = new Set(candidate.split(" ").filter((token) => token.length > 1));
    const overlap = [...expectedTokens].filter((token) => candidateTokens.has(token)).length;
    titleScore = expectedTokens.size ? (overlap / expectedTokens.size) * 60 : 0;
  }

  const start = eventDate(event);
  if (!start || !Number.isFinite(start.getTime())) return titleScore;
  const dayDifference = Math.abs(start.getTime() - referenceDate.getTime()) / 86_400_000;
  const dateScore = dayDifference < 1 ? 20 : dayDifference < 2 ? 10 : dayDifference < 4 ? 4 : 0;
  return titleScore + dateScore;
}

export function findMatchingCalendarEvent(meetingName: string, referenceDate: Date, events: GoogleCalendarEvent[]) {
  const ranked = events
    .filter((event) => event.status !== "cancelled")
    .map((event) => ({ event, score: meetingEventScore(meetingName, referenceDate, event) }))
    .sort((left, right) => right.score - left.score);
  return ranked[0] && ranked[0].score >= 45 ? ranked[0].event : null;
}

export function htmlToPlainText(value: string) {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/p>|<\/div>|<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}
