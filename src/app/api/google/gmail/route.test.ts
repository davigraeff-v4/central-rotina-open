import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-auth", () => ({ requireApiSession: vi.fn(async () => null) }));
vi.mock("@/lib/integrations/google-auth", () => ({ getGoogleAccessToken: vi.fn(async () => "google-access-token") }));

import { POST } from "@/app/api/google/gmail/route";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Gmail route", () => {
  it("marks several messages as read with one Gmail batch request", async () => {
    const gmailFetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
    const response = await POST(new Request("http://localhost/api/google/gmail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageIds: ["message_1", "message-2"] }),
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, messageIds: ["message_1", "message-2"] });
    expect(gmailFetch).toHaveBeenCalledWith("https://gmail.googleapis.com/gmail/v1/users/me/messages/batchModify", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ ids: ["message_1", "message-2"], removeLabelIds: ["UNREAD"] }),
    }));
  });

  it("rejects an empty batch without calling Gmail", async () => {
    const gmailFetch = vi.spyOn(globalThis, "fetch");
    const response = await POST(new Request("http://localhost/api/google/gmail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageIds: [] }),
    }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Mensagens inválidas." });
    expect(gmailFetch).not.toHaveBeenCalled();
  });
});
