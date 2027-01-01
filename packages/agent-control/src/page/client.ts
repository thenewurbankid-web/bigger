// Connects the page to the dev server's hub: announces tools, takes calls, sends results.
import type { PageConfig, Overlay, HubToPage, PageAnnounce, CallResult } from "../contract"
import type { Registry } from "./tools"

const PAGE_ID_KEY = "agent-control-page"
const HEARTBEAT_MS = 15000

/** Connects to the hub and keeps it told of the page's tools. Returns a stop function. */
export function connectToHub(config: PageConfig, registry: Registry, overlay: Overlay): () => void {
  const base = config.base || ""
  const token = encodeURIComponent(config.token)
  const page = encodeURIComponent(pageId())
  const running = new Set<AbortController>()
  let agentName = config.agentName || "Claude"
  let stopped = false

  /** Tells the hub the page's tools and whether it can be seen. */
  function announce(): void {
    if (stopped) return
    const body: PageAnnounce = { url: location.href, title: document.title, visible: document.visibilityState === "visible", tools: registry.list() }
    post(base + "/__agent/tools?t=" + token + "&page=" + page, body)
  }

  /** Handles one message from the hub. */
  async function onMessage(event: MessageEvent): Promise<void> {
    let message: HubToPage
    try {
      message = JSON.parse(String(event.data))
    } catch {
      return
    }
    if (message.type === "agent") {
      agentName = message.name || agentName
      overlay.setAgent(message.connected, agentName)
    } else if (message.type === "call") {
      const controller = new AbortController()
      running.add(controller)
      const result: CallResult = await registry.call(message.id, message.tool, message.input || {}, controller.signal)
      running.delete(controller)
      if (!stopped) post(base + "/__agent/result?t=" + token, result)
    }
  }

  const events = new EventSource(base + "/__agent/events?t=" + token + "&page=" + page)
  events.onmessage = (event) => void onMessage(event)
  events.onopen = announce
  events.onerror = () => overlay.setAgent(false, agentName)
  registry.onChange(announce)
  document.addEventListener("visibilitychange", announce)
  const heartbeat = setInterval(announce, HEARTBEAT_MS)
  announce()

  return () => {
    stopped = true
    events.close()
    clearInterval(heartbeat)
    document.removeEventListener("visibilitychange", announce)
    for (const controller of running) controller.abort()
  }
}

/** This tab's page id, kept across reloads in sessionStorage. */
function pageId(): string {
  try {
    const kept = sessionStorage.getItem(PAGE_ID_KEY)
    if (kept) return kept
    const made = newId()
    sessionStorage.setItem(PAGE_ID_KEY, made)
    return made
  } catch {
    return newId()
  }
}

/** A fresh random id. */
function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

/** Sends JSON to the hub; a failure is quiet (the heartbeat tries again). */
function post(url: string, body: unknown): void {
  try {
    fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {})
  } catch {}
}
