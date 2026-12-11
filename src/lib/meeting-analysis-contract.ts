import { z } from "zod";

const boundedText = (maximum: number) => z.string().trim().max(maximum);

export const meetingAnalysisRequestSchema = z.object({
  title: boundedText(300).min(1),
  description: boundedText(5_000).optional().default(""),
  start: boundedText(100).optional().default(""),
  attendees: z.array(boundedText(200).min(1)).max(100).optional().default([]),
  transcript: boundedText(120_000).min(20),
});

export const meetingActionSchema = z.object({
  title: boundedText(1_000).min(1),
  owner: boundedText(200),
  deadline: boundedText(100),
  priority: z.enum(["alta", "media", "baixa"]),
  party: z.enum(["equipe", "cliente"]),
});

export const meetingAnalysisResultSchema = z.object({
  summary: boundedText(4_000).min(1),
  keyPoints: z.array(boundedText(1_000).min(1)).max(40),
  decisions: z.array(boundedText(1_000).min(1)).max(30),
  actions: z.array(meetingActionSchema).max(50),
});

export type MeetingAnalysisRequest = z.infer<typeof meetingAnalysisRequestSchema>;
export type MeetingAnalysisResult = z.infer<typeof meetingAnalysisResultSchema>;
export type MeetingAction = z.infer<typeof meetingActionSchema>;

export interface MeetingAnalysisResponse {
  analysis: MeetingAnalysisResult;
  meta: {
    provider: "gemini";
    model: string;
    analyzedAt: string;
    promptTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
}
