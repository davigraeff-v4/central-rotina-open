import "server-only";

import { getAppSession } from "@/lib/app-auth";
import { NextResponse } from "next/server";

export async function requireApiSession() {
  if (await getAppSession()) return null;
  return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
}
