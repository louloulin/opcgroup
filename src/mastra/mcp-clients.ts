/**
 * MCP clients — connect opc-group agents to upstream MCP servers
 * (GitHub, web search, etc.) so they can pull structured context.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Configuration: read MCP_SERVERS env (JSON) at startup. Example:
 *
 *   MCP_SERVERS='[{"name":"github","command":"npx","args":["-y","@modelcontextprotocol/server-github"],"env":{"GITHUB_PERSONAL_ACCESS_TOKEN":"..."}}]'
 *
 * Falls back to a no-op stub if not configured.
 */
import { MCPClient } from "@mastra/mcp";

let _client: MCPClient | null = null;
let _initialized = false;

export function getMcpClients(): MCPClient | null {
  if (_initialized) return _client;
  _initialized = true;

  const raw = process.env.MCP_SERVERS;
  if (!raw) {
    console.warn("[mcp-clients] MCP_SERVERS env not set; agents will run without external MCP tools");
    return null;
  }

  let parsed: Array<{ name: string; command: string; args?: string[]; env?: Record<string, string> }> = [];
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    console.warn("[mcp-clients] MCP_SERVERS JSON parse failed:", e instanceof Error ? e.message : e);
    return null;
  }

  if (!Array.isArray(parsed) || parsed.length === 0) return null;

  try {
    _client = new MCPClient({
      servers: Object.fromEntries(parsed.map((s) => [s.name, {
        command: s.command,
        args: s.args ?? [],
        env: s.env ?? {},
      }])),
    });
    return _client;
  } catch (e) {
    console.warn("[mcp-clients] MCPClient init failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
