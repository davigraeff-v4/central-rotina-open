import { describe, expect, it } from "vitest";
import { formatClientMinutes, formatInternalChecklist, formatMeetingActions, formatMeetingDecisions } from "@/lib/meeting-records";

describe("formatação do registro de reunião", () => {
  it("transforma a saída estruturada em campos editáveis", () => {
    expect(formatMeetingDecisions(["Aprovar a nova campanha."])).toBe("- Aprovar a nova campanha.");
    expect(formatMeetingActions([{
      title: "Enviar proposta",
      owner: "Ana",
      deadline: "sexta-feira",
      priority: "alta",
      party: "equipe",
    }])).toBe("- Enviar proposta (Responsável: Ana · Prazo: sexta-feira · Prioridade: alta · Parte: Equipe)");
  });

  it("separa a ata do cliente e o checklist interno", () => {
    const analysis = {
      summary: "Resumo",
      keyPoints: ["Campanha aprovada."],
      decisions: [],
      actions: [
        { title: "Subir campanha", owner: "Ana", deadline: "sexta", priority: "alta" as const, party: "equipe" as const },
        { title: "Enviar acessos", owner: "Cliente", deadline: "amanhã", priority: "media" as const, party: "cliente" as const },
      ],
    };

    expect(formatClientMinutes(analysis)).toContain("## Ações que o cliente precisa nos passar");
    expect(formatClientMinutes(analysis)).toContain("Enviar acessos");
    expect(formatInternalChecklist(analysis.actions)).toContain("Subir campanha");
    expect(formatInternalChecklist(analysis.actions)).not.toContain("Enviar acessos");
  });
});
