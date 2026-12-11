import type { MeetingAction, MeetingAnalysisResponse, MeetingAnalysisResult } from "@/lib/meeting-analysis-contract";

export interface MeetingRecord {
  notes: string;
  decisions: string;
  actions: string;
  processed: boolean;
  updatedAt: string;
  sourceText?: string;
  clientMinutes?: string;
  internalChecklist?: string;
  structuredActions?: MeetingAction[];
  ai?: MeetingAnalysisResponse["meta"];
  automation?: {
    gmailMessageId: string;
    subject: string;
    importedAt: string;
  };
}

export function formatMeetingDecisions(decisions: string[]) {
  return decisions.map((decision) => `- ${decision}`).join("\n");
}

export function formatMeetingActions(actions: MeetingAnalysisResponse["analysis"]["actions"]) {
  return actions.map((action) => {
    const details = [
      action.owner ? `Responsável: ${action.owner}` : "",
      action.deadline ? `Prazo: ${action.deadline}` : "",
      `Prioridade: ${action.priority}`,
      `Parte: ${action.party === "equipe" ? "Equipe" : "Cliente"}`,
    ].filter(Boolean);
    return `- ${action.title}${details.length ? ` (${details.join(" · ")})` : ""}`;
  }).join("\n");
}

function checklistLine(action: MeetingAction) {
  const details = [
    action.owner ? `Responsável: ${action.owner}` : "",
    action.deadline ? `Prazo: ${action.deadline}` : "",
    `Prioridade: ${action.priority}`,
  ].filter(Boolean);
  return `- [ ] ${action.title}${details.length ? ` (${details.join(" · ")})` : ""}`;
}

export function formatClientMinutes(analysis: MeetingAnalysisResult) {
  const teamActions = analysis.actions.filter((action) => action.party === "equipe");
  const clientActions = analysis.actions.filter((action) => action.party === "cliente");
  return [
    "## Principais pontos conversados",
    analysis.keyPoints.length ? analysis.keyPoints.map((point) => `- ${point}`).join("\n") : "- Nenhum ponto relevante identificado.",
    "",
    "## Ações que nossa equipe precisa executar",
    teamActions.length ? teamActions.map(checklistLine).join("\n") : "- Nenhuma ação identificada.",
    "",
    "## Ações que o cliente precisa nos passar",
    clientActions.length ? clientActions.map(checklistLine).join("\n") : "- Nenhuma ação identificada.",
  ].join("\n");
}

export function formatInternalChecklist(actions: MeetingAction[]) {
  const teamActions = actions.filter((action) => action.party === "equipe");
  return teamActions.length ? teamActions.map(checklistLine).join("\n") : "Nenhuma ação interna identificada.";
}

export function formatMeetingReportMarkdown(record: MeetingRecord) {
  return [
    "# Resumo interno",
    record.notes || "Sem resumo.",
    record.decisions ? `\n## Decisões\n${record.decisions}` : "",
    "\n---\n",
    "# Ata para o cliente",
    record.clientMinutes || "Ata ainda não estruturada.",
    "\n---\n",
    "# Checklist interno",
    record.internalChecklist || record.actions || "Nenhuma ação interna identificada.",
  ].filter(Boolean).join("\n");
}
