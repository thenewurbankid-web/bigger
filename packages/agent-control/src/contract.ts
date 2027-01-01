/**
 * The contract of agent-control: every type the page, the hub and the agent side share.
 *
 * How the pieces talk (dev server only, 127.0.0.1, every call carries the run's token `t`):
 *   page  -> hub   GET  /__agent/page.js?t=T      the page runtime, with its config set first
 *   page  -> hub   GET  /__agent/events?t=T&page=P  server-sent events: HubToPage messages
 *   page  -> hub   POST /__agent/tools?t=T&page=P   PageAnnounce: the page's tools now
 *   page  -> hub   POST /__agent/result?t=T       CallResult for a call the hub sent
 *   agent -> hub   POST /__agent/mcp?t=T          MCP over HTTP (JSON-RPC, JSON answers)
 *   agent -> stdio `agent-control mcp --url <hub mcp url>` the same MCP over stdio, for agents without HTTP
 */

/** How much a tool changes. Matches WebMCP's effectHint. "consequential" tools ask the person first. */
export type ToolEffect = "none" | "modifies" | "consequential"

/** A JSON schema for a tool's input (an object schema). */
export interface InputSchema {
  type: "object"
  properties: Record<string, { type: string; description?: string; enum?: string[] }>
  required?: string[]
}

/** What a tool is, without its code: what the hub and the agent see. */
export interface ToolInfo {
  name: string
  description: string
  inputSchema: InputSchema
  effect: ToolEffect
}

/** What an app's own tool gets when it runs: ways to act on the page that the person can watch. */
export interface ToolContext {
  /** Moves the ghost cursor to an element (or a CSS selector), with a short label and the person's words if any. */
  point(target: Element | string, label: string, said?: string): Promise<Element>
  /** Points at an element and clicks it. */
  click(target: Element | string, label?: string): Promise<void>
  /** Points at a text box and types into it, letter by letter, firing input events. */
  type(target: Element | string, text: string): Promise<void>
  /** Asks the person on the page; resolves true only if they press Allow. */
  ask(question: string): Promise<boolean>
  /** What the page shows now. */
  readPage(): PageSnapshot
  /** Fires when the agent's call is cancelled. */
  signal: AbortSignal
}

/** A tool with its code: what an app passes to agentControl.defineTool. */
export interface ToolDefinition extends ToolInfo {
  run(input: Record<string, unknown>, context: ToolContext): Promise<unknown>
}

/** One thing on the page an agent can use, with a ref the built-in tools take. */
export interface PageElement {
  ref: string
  kind: "button" | "link" | "text" | "checkbox" | "choice" | "form"
  label: string
  value?: string
  checked?: boolean
  href?: string
  options?: string[]
  effect: ToolEffect
}

/** What the built-in read tool returns. */
export interface PageSnapshot {
  url: string
  title: string
  text: string
  elements: PageElement[]
}

/** The page tells the hub what it offers (on load and whenever its tools change). */
export interface PageAnnounce {
  url: string
  title: string
  visible: boolean
  tools: ToolInfo[]
}

/** The hub tells a page about the agent, or asks it to run a tool. */
export type HubToPage =
  | { type: "agent"; connected: boolean; name: string }
  | { type: "call"; id: number; tool: string; input: Record<string, unknown> }

/** The page's answer to a call. */
export interface CallResult {
  id: number
  ok: boolean
  output?: unknown
  error?: string
}

/** What the page runtime reads before it starts (set by the injected script or by hand). */
export interface PageConfig {
  /** Where the hub is, e.g. "" for the same origin or "http://127.0.0.1:8977". */
  base: string
  token: string
  /** The name shown on the badge when an agent connects. */
  agentName?: string
  /** Set false to offer only the app's own tools, not the page's buttons, forms and links. */
  scan?: boolean
}

/** The page runtime's public face: window.agentControl. */
export interface AgentControlApi {
  defineTool(tool: ToolDefinition): void
  readPage(): PageSnapshot
  tools(): ToolInfo[]
}

/** The ghost cursor and badge (drawn in a shadow root, so the app's styles don't touch them). */
export interface Overlay {
  setAgent(connected: boolean, name: string): void
  pointAt(element: Element, label: string, said?: string): Promise<void>
  doing(text: string): void
  finished(ok: boolean, error?: string): void
  ask(question: string): Promise<boolean>
}

/** The hub as the dev server holds it. */
export interface Hub {
  /** Handles a request if its path starts with /__agent/; returns false otherwise. */
  handle(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse): boolean
  /** Adds the runtime's script tag to an HTML page. */
  inject(html: string): string
  /** The MCP URL an agent connects to, given the server's origin. */
  mcpUrl(origin: string): string
  readonly token: string
  close(): void
}

export interface HubOptions {
  /** A fixed token (e.g. Bigger Studio's); a random one is made otherwise. */
  token?: string
  /** The MCP server's name as the agent sees it (tools show as mcp__<name>__<tool>). */
  name?: string
  agentName?: string
  /** Set false to offer only the app's own tools (passed to the page as PageConfig.scan). */
  scan?: boolean
  /** Extra script URLs injected after the runtime, e.g. an app's own tools. */
  extraScripts?: string[]
  /** How long a call may take before the agent is told it timed out. Default 5 minutes. */
  callTimeoutMs?: number
}
