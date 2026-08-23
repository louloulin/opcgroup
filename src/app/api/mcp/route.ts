/**
 * MCP HTTP route — exposes the opc-group MCP server over HTTP.
 *
 * Pairs with `agent-self-learning-platform` OpenSpec change.
 *
 * Endpoint: POST /api/mcp  — JSON-RPC style tool calls
 *           GET  /api/mcp  — server info
 *
 * Auth: none (server-to-server). Tighten with a shared secret header for prod.
 */
import server from "@/mastra/mcp-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Tool lookup. We deliberately bypass the MCPServer runtime conversion and
 * use the ORIGINAL `originalTools[name].execute({ context: args })` shape
 * for two reasons:
 *
 *  1. The MCP runtime in @mastra/mcp wraps the user-defined execute in a
 *     CoreToolBuilder pipeline that validates `args` against the schema and
 *     re-wraps it through ToolExecutionContext. Calling the wrapped function
 *     directly with a JSON-RPC `tools/call` payload throws because the
 *     payload shape does not match what the runtime expects.
 *  2. The user-defined tool bodies in `src/mastra/mcp-server.ts` are written
 *     with the legacy `{ context }` destructure, so the original execute
 *     accepts `{ context: args }` directly.
 */
function listTools(): Record<string, {
  description?: string;
  inputSchema?: unknown;
  execute: (args: { context?: unknown }) => Promise<unknown>;
}> {
  const s = server as unknown as {
    originalTools?: Record<string, {
      description?: string;
      inputSchema?: unknown;
      execute?: (args: { context?: unknown }) => Promise<unknown>;
    }>;
    tools?: () => Readonly<Record<string, { description?: string; inputSchema?: unknown }>>;
  };
  const orig = s.originalTools ?? {};
  const meta = typeof s.tools === "function" ? s.tools() : {};
  // Build a lookup that preserves the user-defined execute function but uses
  // the public `tools()` method for name + description + inputSchema.
  const out: Record<string, {
    description?: string;
    inputSchema?: unknown;
    execute: (args: { context?: unknown }) => Promise<unknown>;
  }> = {};
  for (const [name, def] of Object.entries(orig)) {
    if (!def?.execute) continue;
    out[name] = {
      description: (meta as Record<string, { description?: string }>)[name]?.description ?? def.description,
      inputSchema: (meta as Record<string, { inputSchema?: unknown }>)[name]?.inputSchema ?? def.inputSchema,
      execute: def.execute,
    };
  }
  return out;
}

export async function GET(): Promise<Response> {
  const tools = listTools();
  return Response.json({
    name: "opc-group-mcp",
    version: "0.1.0",
    tools: Object.keys(tools),
  });
}

export async function POST(req: Request): Promise<Response> {
  try {
    const body = await req.json();
    const { method, params } = body as { method?: string; params?: Record<string, unknown> };

    if (!method) {
      return Response.json({ error: "missing method" }, { status: 400 });
    }

    const tools = listTools();

    if (method === "tools/list") {
      return Response.json({
        tools: Object.entries(tools).map(([name, t]) => ({
          name,
          description: t.description ?? "",
          inputSchema: t.inputSchema ?? {},
        })),
      });
    }

    if (method === "tools/call") {
      const toolName = params?.name as string;
      const args = params?.arguments ?? {};
      const tool = tools[toolName];
      if (!tool || typeof tool.execute !== "function") {
        return Response.json({ error: `unknown tool: ${toolName}` }, { status: 404 });
      }
      const result = await tool.execute({ context: args });
      return Response.json({ content: [{ type: "text", text: JSON.stringify(result) }] });
    }

    return Response.json({ error: `unknown method: ${method}` }, { status: 400 });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

export const DELETE = GET;
