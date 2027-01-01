// The page runtime: reads window.__AGENT_CONTROL__, draws the overlay, builds the tools, connects.
import type { AgentControlApi, PageConfig, Overlay } from "../contract"
import { createOverlay } from "./overlay"
import { createRegistry } from "./tools"
import { offerToBrowser } from "./webmcp"
import { connectToHub } from "./client"
import { readPage } from "./scan"

declare global {
  interface Window {
    __AGENT_CONTROL__?: PageConfig
    agentControl?: AgentControlApi
  }
}

let started: AgentControlApi | null = null

/** Starts the runtime once: overlay, tools, WebMCP, hub. Returns window.agentControl. */
export function start(config: PageConfig): AgentControlApi {
  if (started) return started
  const overlay = drawOverlay()
  const registry = createRegistry(overlay, { scan: config.scan !== false, agentName: config.agentName })
  const api: AgentControlApi = {
    defineTool: (tool) => registry.define(tool),
    readPage,
    tools: () => registry.list(),
  }
  started = api
  window.agentControl = api
  offerToBrowser(registry)
  if (config.token) connectToHub(config, registry, overlay)
  window.dispatchEvent(new Event("agent-control:ready"))
  return api
}

/** The overlay; if it can't be drawn, a plain stand-in that asks with the browser's own confirm box. */
function drawOverlay(): Overlay {
  try {
    return createOverlay()
  } catch (e) {
    console.warn("agent-control: the overlay could not be drawn", e)
    return {
      setAgent() {},
      pointAt: async () => {},
      doing() {},
      finished() {},
      ask: async (question) => window.confirm(question),
    }
  }
}

/** Starts by itself when the page set window.__AGENT_CONTROL__ first. */
function autoStart(): void {
  const config = typeof window !== "undefined" ? window.__AGENT_CONTROL__ : undefined
  if (!config) return
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => start(config), { once: true })
  else start(config)
}

autoStart()
