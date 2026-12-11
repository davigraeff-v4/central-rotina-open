import { describe, expect, it } from "vitest";

import { meetingAutomationRetryItem, meetingAutomationStageItem, safeMeetingAutomationError } from "@/lib/meeting-automation-queue";

const email = { id: "email-1", subject: "Anotações: Cliente", meetingName: "Cliente" };

describe("fila da automação de reuniões", () => {
  it("registra as etapas sem incrementar tentativas", () => {
    const item = meetingAutomationStageItem(email, undefined, "matching", new Date("2026-07-16T12:00:00Z"));
    expect(item).toMatchObject({ status: "matching", attempts: 0, lastAttemptAt: "2026-07-16T12:00:00.000Z" });
  });

  it("transforma a terceira falha em estado recuperável de falha", () => {
    const current = meetingAutomationRetryItem(email, undefined, "Falhou", undefined, 30, new Date("2026-07-16T10:00:00Z"));
    const second = meetingAutomationRetryItem(email, current, "Falhou", undefined, 30, new Date("2026-07-16T11:00:00Z"));
    const failed = meetingAutomationRetryItem(email, second, "Falhou", undefined, 30, new Date("2026-07-16T12:00:00Z"));

    expect(failed.status).toBe("failed");
    expect(failed.attempts).toBe(3);
    expect(failed.nextAttemptAt).toBeUndefined();
  });

  it("preserva metadados úteis e remove segredos do erro", () => {
    const detail = safeMeetingAutomationError({
      name: "ApiError",
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message: "Authorization: Bearer segredo-principal falhou; token=segredo-secundario",
    });

    expect(detail).toEqual({
      name: "ApiError",
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message: "authorization=[redacted] falhou; token=[redacted]",
    });
  });
});
