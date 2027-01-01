// The hub inside the dev server: serves the runtime, keeps the pages' tools, speaks MCP to the agent.
import { randomBytes } from "node:crypto"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import type { IncomingMessage, ServerResponse } from "node:http"
import type { CallResult, Hub, HubOptions, HubToPage, PageAnnounce, ToolInfo } from "../contract"

const prefix = "/__agent/"
const pageGoneMs = 45_000
const agentGoneMs = 60_000
const localHosts = ["localhost", "127.0.0.1", "[::1]"]
const bodyLimit = 1_000_000

interface OpenPage {
  announce: PageAnnounce
  seen: number
  stream?: ServerResponse
}

interface WaitingCall {
  page: string
  finish(result: CallResult): void
}

interface RpcMessage {
  jsonrpc?: string
  id?: string | number | null
  method?: string
  params?: Record<string, any>
}

const statusTool: ToolInfo = {
  name: "page_status",
  description: "No page of the app is open yet. Call this to see whether one is open now.",
  inputSchema: { type: "object", properties: {} },
  effect: "none",
}

const instructions = [
  "These tools act on the live web page the person is watching, with a cursor they can see.",
  "Call page_read first to see what the page shows.",
  "Tools that take a ref use the refs page_read returns; read again after the page changes.",
  "A tool that asks the person first may return \"The person said no\": then stop and ask them what they want.",
].join(" ")

// Makes a hub that any Node server can route /__agent/ requests to.
export function createHub(options: HubOptions = {}): Hub {
  const token = options.token || randomBytes(18).toString("hex")
  const serverName = options.name || "app"
  const agentName = options.agentName || "Claude"
  const callTimeoutMs = options.callTimeoutMs ?? 300_000
  const pages = new Map<string, OpenPage>()
  const waiting = new Map<number, WaitingCall>()
  let nextCallId = 1
  let lastMcp = 0
  let inFlight = 0
  let connected = false
  let ticks = 0

  const timer = setInterval(tick, 5_000)
  timer.unref()

  // Runs every 5 s: drops closed pages not seen lately, keeps streams alive, updates the agent's state.
  function tick(): void {
    const now = Date.now()
    const keepAlive = ++ticks % 3 === 0
    for (const [id, page] of pages) {
      if (page.stream) {
        if (keepAlive) page.stream.write(": keep-alive\n\n")
      } else if (now - page.seen > pageGoneMs) pages.delete(id)
    }
    checkAgent()
  }

  // Works out whether an agent is connected and tells every page when that changes.
  function checkAgent(): void {
    const now = inFlight > 0 || Date.now() - lastMcp < agentGoneMs
    if (now === connected) return
    connected = now
    for (const page of pages.values()) send(page, agentMessage())
  }

  // The message that tells a page about the agent.
  function agentMessage(): HubToPage {
    return { type: "agent", connected, name: agentName }
  }

  // Sends one server-sent event to a page, if its stream is open.
  function send(page: OpenPage, message: HubToPage): void {
    page.stream?.write("data: " + JSON.stringify(message) + "\n\n")
  }

  // The page the agent acts on: the latest visible page with a stream, else the latest with a stream.
  function targetPage(): [string, OpenPage] | undefined {
    let best: [string, OpenPage] | undefined
    for (const entry of pages) {
      const page = entry[1]
      if (!page.stream) continue
      if (!best) { best = entry; continue }
      const bestPage = best[1]
      const better = page.announce.visible !== bestPage.announce.visible
        ? page.announce.visible
        : page.seen >= bestPage.seen
      if (better) best = entry
    }
    return best
  }

  // A sentence about which page is open, for page_status and for calls with no page.
  function statusText(): string {
    const target = targetPage()
    if (!target) {
      return "No page of the app is open in a browser. Ask the person to open the app (the dev server's URL) in a browser, then list the tools again."
    }
    const a = target[1].announce
    return `The page "${a.title}" is open at ${a.url} (${a.visible ? "visible" : "in a hidden tab"}), with ${a.tools.length} tools.`
  }

  // The tools the agent sees now, as MCP tools.
  function mcpTools(): object[] {
    const target = targetPage()
    const tools = target ? target[1].announce.tools : [statusTool]
    return tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: { readOnlyHint: tool.effect === "none", destructiveHint: tool.effect === "consequential" },
    }))
  }

  // Sends a call to the target page and waits for its result.
  function callPage(tool: string, input: Record<string, unknown>): Promise<CallResult> {
    const target = targetPage()
    if (!target) return Promise.resolve({ id: 0, ok: false, error: statusText() })
    const [pageId, page] = target
    if (!page.announce.tools.some((t) => t.name === tool)) {
      return Promise.resolve({ id: 0, ok: false, error: `The page has no tool named "${tool}". List the tools again.` })
    }
    const id = nextCallId++
    inFlight++
    checkAgent()
    return new Promise((resolve) => {
      const timeout = setTimeout(() => finish({ id, ok: false, error: `The page did not answer within ${Math.round(callTimeoutMs / 1000)} s.` }), callTimeoutMs)
      // Ends the call once, whichever comes first: the result, the timeout, or the page closing.
      function finish(result: CallResult): void {
        if (!waiting.delete(id)) return
        clearTimeout(timeout)
        inFlight--
        lastMcp = Date.now()
        resolve(result)
      }
      waiting.set(id, { page: pageId, finish })
      send(page, { type: "call", id, tool, input })
    })
  }

  // Fails the calls sent to a page that closed or reloaded.
  function failCallsFor(pageId: string): void {
    for (const call of waiting.values()) {
      if (call.page === pageId) {
        call.finish({ id: 0, ok: false, error: "The page closed or reloaded before the tool finished. Call page_read to see where it is now." })
      }
    }
  }

  // Answers one JSON-RPC message; undefined for a notification.
  async function answerRpc(message: RpcMessage): Promise<object | undefined> {
    const id = message.id
    if (id === undefined || id === null) return undefined
    const reply = (result: object) => ({ jsonrpc: "2.0", id, result })
    const params = message.params || {}
    switch (message.method) {
      case "initialize":
        return reply({
          protocolVersion: typeof params.protocolVersion === "string" ? params.protocolVersion : "2025-06-18",
          capabilities: { tools: { listChanged: true } },
          serverInfo: { name: serverName, version: "0.1.0" },
          instructions,
        })
      case "ping":
        return reply({})
      case "tools/list":
        return reply({ tools: mcpTools() })
      case "tools/call": {
        const name = String(params.name || "")
        if (name === statusTool.name) return reply(textResult(statusText(), false))
        const result = await callPage(name, params.arguments || {})
        return reply(result.ok
          ? textResult(JSON.stringify(result.output ?? null, null, 1), false)
          : textResult(result.error || "The tool failed.", true))
      }
      default:
        return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown method: ${message.method}` } }
    }
  }

  // Handles POST /__agent/mcp: one JSON-RPC message or a batch, answered as JSON.
  async function handleMcp(req: IncomingMessage, res: ServerResponse): Promise<void> {
    lastMcp = Date.now()
    checkAgent()
    if (req.method !== "POST") return reply(res, 405, "Use POST.")
    let body: unknown
    try {
      body = JSON.parse(await readBody(req))
    } catch {
      return json(res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })
    }
    const messages = (Array.isArray(body) ? body : [body]) as RpcMessage[]
    const answers = (await Promise.all(messages.map(answerRpc))).filter((a) => a !== undefined)
    if (messages.some((m) => m && m.method === "initialize")) {
      res.setHeader("Mcp-Session-Id", randomBytes(16).toString("hex"))
    }
    if (answers.length === 0) return reply(res, 202, "")
    json(res, 200, Array.isArray(body) ? answers : answers[0])
  }

  // Handles GET /__agent/events: the page's stream of HubToPage messages.
  function handleEvents(res: ServerResponse, pageId: string): void {
    const page = pages.get(pageId) || { announce: { url: "", title: "", visible: false, tools: [] }, seen: Date.now() }
    pages.set(pageId, page)
    page.stream?.end()
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" })
    res.write(": open\n\n")
    page.stream = res
    page.seen = Date.now()
    send(page, agentMessage())
    res.on("close", () => {
      if (page.stream !== res) return
      page.stream = undefined
      page.seen = Date.now()
      failCallsFor(pageId)
    })
  }

  // Handles POST /__agent/tools: the page says what it offers now.
  async function handleTools(req: IncomingMessage, res: ServerResponse, pageId: string): Promise<void> {
    const announce = JSON.parse(await readBody(req)) as PageAnnounce
    const page = pages.get(pageId)
    if (page) {
      page.announce = announce
      page.seen = Date.now()
    } else pages.set(pageId, { announce, seen: Date.now() })
    reply(res, 204, "")
  }

  // Handles POST /__agent/result: the page's answer to a call.
  async function handleResult(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const result = JSON.parse(await readBody(req)) as CallResult
    waiting.get(result.id)?.finish(result)
    reply(res, 204, "")
  }

  // Handles GET /__agent/page.js: the runtime with its config set first.
  function handlePageScript(req: IncomingMessage, res: ServerResponse): void {
    const host = req.headers.host || ""
    const from = originOf(req.headers.origin) || originOf(req.headers.referer)
    const base = !from || from === "http://" + host ? "" : "http://" + host
    const config = "window.__AGENT_CONTROL__ = " + JSON.stringify(options.scan === false ? { base, token, agentName, scan: false } : { base, token, agentName }) + ";\n"
    const runtime = readFileSync(fileURLToPath(new URL("./page.js", import.meta.url)), "utf8")
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" })
    res.end(config + runtime)
  }

  // Routes one request; returns false if it isn't the hub's.
  function handle(req: IncomingMessage, res: ServerResponse): boolean {
    const url = new URL(req.url || "/", "http://hub")
    if (!url.pathname.startsWith(prefix)) return false
    const origin = req.headers.origin
    if (origin) {
      if (!isLocal(origin)) { reply(res, 403, "Only pages on this computer may use the hub."); return true }
      res.setHeader("Access-Control-Allow-Origin", origin)
      res.setHeader("Vary", "Origin")
      res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id")
    }
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version")
      reply(res, 204, "")
      return true
    }
    const path = url.pathname.slice(prefix.length)
    const bearer = req.headers.authorization === "Bearer " + token
    if (url.searchParams.get("t") !== token && !(path === "mcp" && bearer)) {
      reply(res, 403, "Wrong or missing token.")
      return true
    }
    const pageId = url.searchParams.get("page") || ""
    const route = (): Promise<void> | void => {
      if (path === "page.js" && req.method === "GET") return handlePageScript(req, res)
      if (path === "events" && req.method === "GET" && pageId) return handleEvents(res, pageId)
      if (path === "tools" && req.method === "POST" && pageId) return handleTools(req, res, pageId)
      if (path === "result" && req.method === "POST") return handleResult(req, res)
      if (path === "mcp") return handleMcp(req, res)
      reply(res, 404, "Not found.")
    }
    Promise.resolve()
      .then(route)
      .catch((error: unknown) => { if (!res.headersSent) reply(res, 400, String(error)) })
    return true
  }

  // Adds the runtime's script tag (and any extra ones) right after <head>.
  function inject(html: string): string {
    const t = "t=" + encodeURIComponent(token)
    const extras = (options.extraScripts || []).map((src) => {
      const join = src.includes("?") ? "&" : "?"
      return `<script type="module" src="${src}${join}${t}"></script>`
    })
    const tags = `<script src="${prefix}page.js?${t}"></script>` + extras.join("")
    const at = headEnd(html)
    return html.slice(0, at) + tags + html.slice(at)
  }

  // Ends every stream, call and timer.
  function close(): void {
    clearInterval(timer)
    for (const call of [...waiting.values()]) call.finish({ id: 0, ok: false, error: "The dev server stopped." })
    for (const page of pages.values()) page.stream?.end()
    pages.clear()
  }

  return {
    handle,
    inject,
    mcpUrl: (origin: string) => origin + prefix + "mcp?t=" + encodeURIComponent(token),
    token,
    close,
  }
}

// Where the text just after the opening <head> tag starts, or 0 if there is none.
function headEnd(html: string): number {
  const lower = html.toLowerCase()
  let at = lower.indexOf("<head")
  while (at !== -1) {
    const next = lower.charAt(at + 5)
    if (next === ">" || next === " " || next === "\n" || next === "\t" || next === "\r") {
      const close = lower.indexOf(">", at)
      return close === -1 ? 0 : close + 1
    }
    at = lower.indexOf("<head", at + 5)
  }
  return 0
}

// The origin of a URL header, or "" if it has none.
function originOf(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value) return ""
  try {
    return new URL(value).origin
  } catch {
    return ""
  }
}

// Whether an Origin header names this computer.
function isLocal(origin: string): boolean {
  try {
    return localHosts.includes(new URL(origin).hostname)
  } catch {
    return false
  }
}

// Reads a request body as text, up to a limit.
function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > bodyLimit) { reject(new Error("Body too large.")); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
  })
}

// Wraps a tool's text as an MCP tool result.
function textResult(text: string, isError: boolean): object {
  return { content: [{ type: "text", text }], isError }
}

// Sends a plain-text answer.
function reply(res: ServerResponse, status: number, text: string): void {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" })
  res.end(text)
}

// Sends a JSON answer.
function json(res: ServerResponse, status: number, value: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" })
  res.end(JSON.stringify(value))
}
