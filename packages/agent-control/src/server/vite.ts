// agent-control/vite: the Vite plugin. Only in `vite dev` (apply: "serve"), so a production build holds none of it.
import type { Hub, HubOptions } from "../contract"
import { createHub } from "./hub"
import { randomBytes } from "node:crypto"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

// The Vite plugin: adds the hub to the dev server and the runtime's script tag to index.html.
export default function agentControl(options: HubOptions = {}): any {
  let hub: Hub | undefined
  return {
    name: "agent-control",
    apply: "serve",
    configureServer(server: any) {
      const own = createHub({ ...options, token: options.token || keptToken(server.config?.root || process.cwd()) })
      hub = own
      server.middlewares.use((req: any, res: any, next: () => void) => {
        if (!own.handle(req, res)) next()
      })
      server.httpServer?.once("listening", () => {
        const origin = localOrigin(server)
        console.log(`agent-control: connect Claude Code with:  claude mcp add --transport http ${options.name || "app"} ${own.mcpUrl(origin)}`)
      })
      const closeServer = server.close.bind(server)
      server.close = () => {
        own.close()
        return closeServer()
      }
    },
    transformIndexHtml(html: string) {
      return hub ? hub.inject(html) : html
    },
  }
}

// The dev server's local origin, e.g. http://localhost:5173.
function localOrigin(server: any): string {
  const url = server.resolvedUrls?.local?.[0]
  if (url) return new URL(url).origin
  const address = server.httpServer?.address()
  const port = address && typeof address === "object" ? address.port : server.config?.server?.port
  return "http://localhost:" + port
}

// The project's token, kept in node_modules/.cache so it stays the same when Vite restarts and Claude Code's saved URL keeps working.
function keptToken(root: string): string {
  const dir = join(root, "node_modules", ".cache", "agent-control"), file = join(dir, "token")
  try { const kept = readFileSync(file, "utf8").trim(); if (kept.length >= 16) return kept } catch {}
  const token = randomBytes(18).toString("hex")
  try { mkdirSync(dir, { recursive: true }); writeFileSync(file, token + "\n", { mode: 0o600 }) } catch {}
  return token
}
