import { timingSafeEqual } from "node:crypto";
export type MeetingWebhookAuthorizationStatus = "authorized" | "unauthorized" | "not-configured";

export function meetingWebhookAuthorizationStatus(
  authorization: string | null,
  configuredSecret = process.env.MEETING_WEBHOOK_SECRET,
): MeetingWebhookAuthorizationStatus {
  const secret = configuredSecret?.trim();
  if (!secret || secret.length < 32) return "not-configured";
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return "unauthorized";
  const expected = Buffer.from(secret, "utf8");
  const received = Buffer.from(match[1].trim(), "utf8");
  return expected.length === received.length && timingSafeEqual(expected, received) ? "authorized" : "unauthorized";
}
