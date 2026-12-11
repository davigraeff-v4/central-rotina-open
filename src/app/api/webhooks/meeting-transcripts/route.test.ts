import { afterEach, describe, expect, it, vi } from "vitest";

import { GET, POST } from "@/app/api/webhooks/meeting-transcripts/route";

const originalSecret = process.env.MEETING_WEBHOOK_SECRET;
const secret = "meeting-webhook-secret-with-at-least-32-characters";

afterEach(() => {
  vi.restoreAllMocks();
  if (originalSecret === undefined) delete process.env.MEETING_WEBHOOK_SECRET;
  else process.env.MEETING_WEBHOOK_SECRET = originalSecret;
});

describe("meeting transcript webhook", () => {
  it("exposes a public health response without running any automation", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, endpoint: "meeting-transcripts", accepts: "POST" });
  });

  it("requires the dedicated bearer secret", async () => {
    process.env.MEETING_WEBHOOK_SECRET = secret;
    const response = await POST(new Request("http://localhost/api/webhooks/meeting-transcripts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: "conteúdo externo" }),
    }));

    expect(response.status).toBe(401);
  });

  it("acknowledges an external JSON payload with a traceable receipt", async () => {
    process.env.MEETING_WEBHOOK_SECRET = secret;
    const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const response = await POST(new Request("http://localhost/api/webhooks/meeting-transcripts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
        "Idempotency-Key": "external-run-123",
      },
      body: JSON.stringify({ transcript: "conteúdo externo", meeting: "Cliente Acme" }),
    }));
    const body = await response.json() as { status: string; requestId: string; receiptId: string };

    expect(response.status).toBe(202);
    expect(body).toMatchObject({ status: "received", requestId: "external-run-123" });
    expect(body.receiptId).toMatch(/^[a-f0-9]{24}$/);
    expect(log).toHaveBeenCalledOnce();
  });
});
