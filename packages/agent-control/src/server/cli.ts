// The command: `agent-control hub [--port 8977] [--token T]` (a hub on its own, for any local server: add its script tag),
// `agent-control serve <folder> [--port 8978]` (a static server with the hub), `agent-control mcp --url <mcp url>` (stdio).
import { createServer } from "node:http"
import { readFile, stat } from "node:fs/promises"
import { extname, join, resolve, sep } from "node:path"
import type { IncomingMessage, ServerResponse } from "node:http"
import { createHub } from "./hub"
import { runStdioProxy } from "./stdio"

const usage = `agent-control: lets a coding agent use a local web page while you watch.

  agent-control hub [--port 8977] [--host 127.0.0.1] [--token T] [--name app]
      a hub on its own; paste the script tag it prints into any local page
  agent-control serve <folder> [--port 8978] [--host 127.0.0.1] [--name app]
      serves a folder, with the hub added to its HTML pages
  agent-control mcp --url <mcp url>
      the hub's MCP over stdio, for agents that only speak stdio`

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm", ".woff2": "font/woff2",
}

// Reads `--name value` flags and plain words from the command line.
function parseArgs(args: string[]): { words: string[]; flags: Record<string, string> } {
  const words: string[] = []
  const flags: Record<string, string> = {}
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) flags[args[i].slice(2)] = args[++i] ?? ""
    else words.push(args[i])
  }
  return { words, flags }
}

// Starts a server with the hub, and maybe a static folder, and prints how to connect.
function startServer(flags: Record<string, string>, defaultPort: number, folder?: string): void {
  const host = flags.host || "127.0.0.1"
  const port = Number(flags.port || defaultPort)
  const name = flags.name || "app"
  const hub = createHub({ token: flags.token, name })
  const server = createServer((req, res) => {
    if (hub.handle(req, res)) return
    if (folder) serveFile(folder, hub.inject, req, res)
    else { res.writeHead(404); res.end() }
  })
  server.listen(port, host, () => {
    const origin = `http://${host.includes(":") ? `[${host}]` : host}:${port}`
    if (folder) console.log(`agent-control: serving ${folder} at ${origin}/`)
    else console.log(`agent-control: hub at ${origin}. Add this to your page's <head>:\n  <script src="${origin}/__agent/page.js?t=${hub.token}"></script>`)
    console.log(`agent-control: connect Claude Code with:  claude mcp add --transport http ${name} ${hub.mcpUrl(origin)}`)
  })
}

// Serves one file from the folder (never outside it); HTML pages get the hub's script tag.
async function serveFile(folder: string, inject: (html: string) => string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const root = resolve(folder)
  try {
    const path = decodeURIComponent(new URL(req.url || "/", "http://local").pathname)
    let file = resolve(root, "." + path)
    if (file !== root && !file.startsWith(root + sep)) throw new Error("outside")
    if ((await stat(file)).isDirectory()) file = join(file, "index.html")
    const type = types[extname(file).toLowerCase()] || "application/octet-stream"
    const body = await readFile(file)
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" })
    res.end(type.startsWith("text/html") ? inject(body.toString("utf8")) : body)
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" })
    res.end("Not found.")
  }
}

// Runs the command named on the command line.
function main(args: string[]): void {
  const { words, flags } = parseArgs(args)
  const command = words[0]
  if (command === "hub") return startServer(flags, 8977)
  if (command === "serve" && words[1]) return startServer(flags, 8978, words[1])
  if (command === "mcp" && flags.url) return runStdioProxy(flags.url)
  console.error(usage)
  process.exitCode = 1
}

main(process.argv.slice(2))
