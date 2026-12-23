import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { publicUrl, type McpTool } from './mcp';

type Fetch = (url: string | URL, init?: RequestInit) => Promise<Response>;
const TIMEOUT = 20_000;

/** Abre una conexión, hace el trabajo y la cierra. `auto` cubre servidores nuevos y anteriores a 2026-07-28. */
async function withClient<T>(target: { url: string; token?: string | undefined }, work: (client: Client) => Promise<T>, send: Fetch) {
  const guarded: Fetch = async (url, init) => {
    if (!publicUrl(String(url))) throw new Error('Dirección no permitida.');
    // Sin redirecciones: podrían llevar el token o la petición a otro sitio.
    const response = await send(url, { ...init, redirect: 'manual', signal: init?.signal ?? AbortSignal.timeout(TIMEOUT) });
    if (response.status >= 300 && response.status < 400) throw new Error('El servidor MCP redirige a otra dirección. Usa la URL final.');
    return response;
  };
  const client = new Client({ name: 'abstract', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  const transport = new StreamableHTTPClientTransport(new URL(target.url), {
    fetch: guarded, ...(target.token ? { requestInit: { headers: { Authorization: `Bearer ${target.token}` } } } : {}),
  });
  try {
    await client.connect(transport, { timeout: TIMEOUT });
    return await work(client);
  } finally {
    await client.close().catch(() => undefined);
  }
}

export function listMcpTools(target: { url: string; token?: string | undefined }, send: Fetch = fetch) {
  return withClient(target, async client => {
    const { tools } = await client.listTools(undefined, { timeout: TIMEOUT });
    return tools.slice(0, 40).map((tool): McpTool => ({ name: tool.name, description: (tool.description ?? '').slice(0, 500), inputSchema: tool.inputSchema }));
  }, send);
}

export function callMcpTool(target: { url: string; token?: string | undefined }, name: string, args: Record<string, unknown>, send: Fetch = fetch) {
  return withClient(target, async client => {
    const result = await client.callTool({ name, arguments: args }, { timeout: TIMEOUT });
    const content = (result.content ?? []) as { type: string; text?: string }[];
    const text = content.map(item => item.type === 'text' ? item.text ?? '' : `[contenido ${item.type} no mostrado]`).join('\n')
      || JSON.stringify(result.structuredContent ?? {});
    return { isError: !!result.isError, text: text.slice(0, 8000) };
  }, send);
}
