import { requireApiSession } from "@/lib/api-auth";
import { getEkyteTasks } from "@/lib/integrations/ekyte";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const unauthorized = await requireApiSession();
  if (unauthorized) return unauthorized;
  try {
    const tasks = await getEkyteTasks();
    return NextResponse.json({ tasks, syncedAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao consultar o Ekyte.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
