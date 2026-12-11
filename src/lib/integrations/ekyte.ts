import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export interface EkyteTask {
  id: number;
  title: string;
  situation: number;
  priority?: number;
  priorityGroup?: number;
  currentDueDate?: string;
  phaseDueDate?: string;
  creationDate?: string;
  workspaceId?: number;
  workspace?: { id: number; name: string };
  executor?: { id: string; userName: string; email?: string };
  phase?: { id: number; name: string };
  ctcTaskProject?: { id: number; name: string; alias?: string };
  ctcTaskType?: { id: number; name: string };
  tags?: Array<{ id: number; name: string; color?: string }>;
  read?: number;
}

type McpTextContent = { type: "text"; text: string };

async function callEkyteTool<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const url = process.env.EKYTE_MCP_URL;
  if (!url) throw new Error("MCP do Ekyte não configurado.");

  const client = new Client({ name: "central-rotina", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(new URL(url));

  try {
    await client.connect(transport);
    const result = await client.callTool({ name, arguments: args });
    if (result.isError) throw new Error(`O Ekyte recusou a consulta ${name}.`);

    if (!Array.isArray(result.content)) throw new Error("O Ekyte retornou uma resposta inválida.");
    const textBlock = result.content.find(
      (item): item is McpTextContent =>
        typeof item === "object" && item !== null && "type" in item && item.type === "text" && "text" in item && typeof item.text === "string",
    );
    if (!textBlock) throw new Error("O Ekyte retornou uma resposta sem dados.");
    return JSON.parse(textBlock.text) as T;
  } finally {
    await client.close().catch(() => undefined);
  }
}

let resolvedUserId: { url: string; id: string } | null = null;

/**
 * O ID do usuário no Ekyte vem de EKYTE_USER_ID; quando ausente, é descoberto pelo próprio
 * token do MCP (ferramenta get_current_user), então só a URL do MCP é obrigatória.
 */
export async function resolveEkyteUserId() {
  const configured = process.env.EKYTE_USER_ID?.trim();
  if (configured) return configured;
  const url = process.env.EKYTE_MCP_URL;
  if (!url) throw new Error("MCP do Ekyte não configurado.");
  if (resolvedUserId?.url === url) return resolvedUserId.id;
  const me = await callEkyteTool<{ id?: string }>("get_current_user", {});
  if (!me.id) throw new Error("Não foi possível identificar o usuário do Ekyte.");
  resolvedUserId = { url, id: me.id };
  return me.id;
}

export async function getEkyteTasks() {
  const userId = await resolveEkyteUserId();

  const tasks = await callEkyteTool<EkyteTask[]>("list_tasks", {
    limit: 200,
    relatedId: userId,
    situation: "10",
    order: 50,
  });
  return tasks.filter((task) => task.situation === 10);
}

export async function checkEkyteConnection() {
  const userId = await resolveEkyteUserId();
  const users = await callEkyteTool<Array<{ id: string }>>("list_all_users_with_profile", {
    textKey: 10,
    textSearch: userId,
  });
  return users.some((user) => user.id === userId);
}
