import { analyzeMeetingWithGemini, MeetingAnalysisConfigurationError, MeetingAnalysisResponseError } from "@/lib/ai/meeting-analysis";
import { requireApiSession } from "@/lib/api-auth";
import { meetingAnalysisRequestSchema } from "@/lib/meeting-analysis-contract";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const maximumPayloadBytes = 500_000;

function providerStatus(error: unknown) {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

export async function POST(request: Request) {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maximumPayloadBytes) {
    return NextResponse.json({ error: "A transcrição ultrapassa o limite permitido." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Conteúdo inválido." }, { status: 400 });
  }

  const input = meetingAnalysisRequestSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json({ error: "Informe uma transcrição com pelo menos 20 caracteres." }, { status: 400 });
  }

  try {
    return NextResponse.json(await analyzeMeetingWithGemini(input.data));
  } catch (error) {
    if (error instanceof MeetingAnalysisConfigurationError) {
      return NextResponse.json({ error: "O Gemini ainda não está configurado no servidor." }, { status: 503 });
    }
    if (providerStatus(error) === 429) {
      return NextResponse.json({ error: "O limite temporário do Gemini foi atingido. Tente novamente em alguns minutos." }, { status: 429 });
    }
    if (error instanceof MeetingAnalysisResponseError) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }

    const details = error instanceof Error ? { name: error.name, message: error.message } : { name: "UnknownError" };
    console.error("Falha ao analisar reunião com Gemini.", details);
    return NextResponse.json({ error: "Não foi possível analisar a reunião agora." }, { status: 502 });
  }
}
