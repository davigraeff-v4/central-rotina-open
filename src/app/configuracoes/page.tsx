import { ConnectionsWorkspace } from "@/components/connections-workspace";

export default async function ConfiguracoesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const googleStatus = typeof query.google === "string" ? query.google : undefined;
  return <ConnectionsWorkspace googleStatus={googleStatus} />;
}
