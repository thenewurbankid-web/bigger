// The stdio MCP server that forwards to a hub's MCP URL, for agents that only speak stdio.
import { createInterface } from "node:readline"

// Reads JSON-RPC lines on stdin, posts each to the hub, writes the answers on stdout.
export function runStdioProxy(mcpUrl: string): void {
  let session = ""
  const lines = createInterface({ input: process.stdin })
  lines.on("line", (line) => {
    if (line.trim()) forward(line)
  })
  // Posts one message and writes its answer, if it has one.
  async function forward(line: string): Promise<void> {
    let id: unknown = null
    try {
      id = JSON.parse(line).id ?? null
    } catch {}
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }
      if (session) headers["Mcp-Session-Id"] = session
      const res = await fetch(mcpUrl, { method: "POST", headers, body: line })
      session = res.headers.get("mcp-session-id") || session
      const text = await res.text()
      if (res.status === 202 || !text.trim()) return
      if (!res.ok) throw new Error(`The hub answered ${res.status}: ${text}`)
      process.stdout.write(text.trim() + "\n")
    } catch (error) {
      if (id === null) return
      const message = `Could not reach the dev server's hub (${error instanceof Error ? error.message : error}). Is the dev server running?`
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32000, message } }) + "\n")
    }
  }
}
