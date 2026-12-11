export type MeetingAutomationItemStatus = "collected" | "matching" | "analyzing" | "review" | "retry" | "failed" | "skipped";

export interface MeetingAutomationErrorDetail {
  name: string;
  message: string;
  status?: number;
  code?: string;
}

export interface MeetingAutomationItem {
  emailId: string;
  subject: string;
  meetingName: string;
  status: MeetingAutomationItemStatus;
  attempts: number;
  lastAttemptAt: string;
  nextAttemptAt?: string;
  eventId?: string;
  error?: string;
  errorDetail?: MeetingAutomationErrorDetail;
}

export interface MeetingAutomationState {
  lastRunAt?: string;
  lastCompletedAt?: string;
  lastTrigger?: "cron" | "screen" | "manual";
  backoffUntil?: string;
  items: Record<string, MeetingAutomationItem>;
  lastSummary?: MeetingAutomationRunSummary;
}

export interface MeetingAutomationRunSummary {
  found: number;
  processed: number;
  skipped: number;
  retry: number;
  failed?: number;
  busy?: boolean;
  backoff?: boolean;
}

export interface MeetingAutomationResponse {
  ok: boolean;
  state: MeetingAutomationState;
  summary: MeetingAutomationRunSummary;
}
