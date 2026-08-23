# mastra-mcp Specification

## Purpose
TBD - created by archiving change agent-self-learning-platform. Update Purpose after archive.
## Requirements
### Requirement: MCP server exposes OPC data

`src/mastra/mcp-server.ts` MUST register a Mastra MCP server with tools for: `list_sources`, `list_recent_items`, `get_agent_run`, `search_items`. The server MUST be reachable over SSE via `/api/mcp`.

#### Scenario: External MCP client lists sources
- **WHEN** an MCP client (e.g. Claude Desktop) connects to `/api/mcp` and calls `list_sources`
- **THEN** it MUST receive the same JSON shape `/admin/sources` uses
- **AND** credentials MUST be required (admin bearer token)

### Requirement: MCP clients registered on the Mastra instance

`src/mastra/mcp-clients.ts` MUST register MCP clients for `github` and `web_search` so agents can use them as tools without bespoke integrations.

#### Scenario: Discovery Agent uses GitHub MCP
- **WHEN** Discovery is asked to "summarize the last 5 issues in mastra-ai/mastra"
- **THEN** the agent MUST be able to call `mcp.github.list_issues` via the registered MCP client
- **AND** the result MUST be returned to the agent in <5s

