import { describe, expect, it } from "vitest";
import type { GoogleCalendarEvent } from "@/lib/google-data";
import { extractMeetingName, findMatchingCalendarEvent, htmlToPlainText, isExcludedMeeting, normalizeMeetingTitle } from "@/lib/meeting-transcripts";

function event(id: string, summary: string, dateTime: string): GoogleCalendarEvent {
  return {
    id,
    summary,
    start: { dateTime },
    end: { dateTime: new Date(new Date(dateTime).getTime() + 60 * 60_000).toISOString() },
  };
}

describe("extractMeetingName", () => {
  it("reconhece assuntos de anotações em português e inglês", () => {
    expect(extractMeetingName('Anotações: "Check-in Cliente Exemplo + Acme" em 14/07/2026')).toBe("Check-in Cliente Exemplo + Acme");
    expect(extractMeetingName("Anotações: Reunião Cliente Acme - 14/07/2026")).toBe("Reunião Cliente Acme");
    expect(extractMeetingName('Meeting notes: "Client Weekly" on July 14, 2026')).toBe("Client Weekly");
  });
});

describe("normalização e filtros", () => {
  it("normaliza acentos e variações de caixa e pontuação", () => {
    expect(normalizeMeetingTitle("Check-in Óleos + Acme")).toBe("check in oleos acme");
  });

  it("exclui compromissos pessoais e dailies", () => {
    expect(isExcludedMeeting("Daily | Equipe")).toBe(true);
    expect(isExcludedMeeting("Almoço com o time")).toBe(true);
    expect(isExcludedMeeting("Check-in Cliente Acme")).toBe(false);
  });
});

describe("findMatchingCalendarEvent", () => {
  it("prioriza título semelhante e data próxima", () => {
    const events = [
      event("old", "Check-in Cliente Acme + Acme", "2026-07-10T10:00:00-03:00"),
      event("expected", "Check-in Cliente Acme + Acme", "2026-07-14T10:00:00-03:00"),
      event("other", "Check-in Outro Cliente", "2026-07-14T10:00:00-03:00"),
    ];

    expect(findMatchingCalendarEvent("Check-in Cliente Acme", new Date("2026-07-14T12:00:00-03:00"), events)?.id).toBe("expected");
  });

  it("não vincula uma reunião sem similaridade suficiente", () => {
    expect(findMatchingCalendarEvent("Cliente Acme", new Date("2026-07-14T12:00:00-03:00"), [
      event("other", "Planejamento interno", "2026-07-14T10:00:00-03:00"),
    ])).toBeNull();
  });
});

describe("htmlToPlainText", () => {
  it("preserva quebras úteis e remove scripts", () => {
    expect(htmlToPlainText("<p>Decisão &amp; contexto</p><script>ignorar()</script><div>Enviar proposta</div>"))
      .toBe("Decisão & contexto\nEnviar proposta");
  });
});
