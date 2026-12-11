import { describe, expect, it } from "vitest";
import { meetingAnalysisRequestSchema, meetingAnalysisResultSchema } from "@/lib/meeting-analysis-contract";

describe("meetingAnalysisRequestSchema", () => {
  it("aceita o contexto mínimo de uma reunião", () => {
    const result = meetingAnalysisRequestSchema.parse({
      title: "Check-in Cliente Acme",
      transcript: "Ana ficou responsável por enviar a proposta até sexta-feira.",
    });

    expect(result.description).toBe("");
    expect(result.attendees).toEqual([]);
  });

  it("rejeita transcrições curtas e conteúdo excessivo", () => {
    expect(meetingAnalysisRequestSchema.safeParse({ title: "Reunião", transcript: "curta" }).success).toBe(false);
    expect(meetingAnalysisRequestSchema.safeParse({ title: "Reunião", transcript: "x".repeat(120_001) }).success).toBe(false);
  });
});

describe("meetingAnalysisResultSchema", () => {
  it("valida o contrato estruturado usado pelo Gemini", () => {
    const result = meetingAnalysisResultSchema.parse({
      summary: "A proposta comercial foi alinhada.",
      keyPoints: ["A campanha precisa ser revisada."],
      decisions: ["Enviar a proposta até sexta-feira."],
      actions: [{
        title: "Enviar proposta",
        owner: "Ana",
        deadline: "sexta-feira",
        priority: "alta",
        party: "equipe",
      }],
    });

    expect(result.actions[0].owner).toBe("Ana");
    expect(result.actions[0].party).toBe("equipe");
  });

  it("rejeita prioridades fora do contrato", () => {
    const result = meetingAnalysisResultSchema.safeParse({
      summary: "Resumo",
      keyPoints: [],
      decisions: [],
      actions: [{ title: "Enviar proposta", owner: "", deadline: "", priority: "urgente", party: "equipe" }],
    });

    expect(result.success).toBe(false);
  });
});
