// Checks the hub end to end: a fake page and a fake agent talk through it; and the Vite plugin in build and dev.
import { test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdtempSync, writeFileSync, readdirSync, readFileSync, statSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createHub } from "../dist/server.js"
import agentControl from "../dist/vite.js"

// Starts a hub on its own server on a free port.
async function startHub(options = {}) {
  const hub = createHub({ token: "tok", name: "test", ...options })
  const server = createServer((req, res) => { if (!hub.handle(req, res)) { res.writeHead(404); res.end() } })
  await new Promise((done) => server.listen(0, "127.0.0.1", done))
  const origin = `http://127.0.0.1:${server.address().port}`
  const stop = () => { hub.close(); server.closeAllConnections(); server.close() }
  return { hub, origin, stop }
}

// Opens a page's event stream and returns a way to wait for the next message that matches.
async function openEvents(url) {
  const controller = new AbortController()
  const res = await fetch(url, { signal: controller.signal })
  assert.equal(res.headers.get("content-type"), "text/event-stream")
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  const messages = []
  let buffer = ""
  let wake = () => {}
  ;(async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) return
        buffer += decoder.decode(value, { stream: true })
        let at
        while ((at = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, at)
          buffer = buffer.slice(at + 2)
          if (block.startsWith("data: ")) { messages.push(JSON.parse(block.slice(6))); wake() }
        }
      }
    } catch {}
  })()
  // Waits for (and removes) the first message that matches.
  async function next(match) {
    for (;;) {
      const i = messages.findIndex(match)
      if (i !== -1) return messages.splice(i, 1)[0]
      await new Promise((done) => { wake = done })
    }
  }
  return { next, close: () => controller.abort() }
}

// Sends one JSON-RPC call to the MCP endpoint.
async function rpc(url, method, params, id = 1, headers = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  })
  return { res, body: res.status === 200 ? await res.json() : await res.text() }
}

const tool = {
  name: "page_read", description: "Reads the page.", effect: "none",
  inputSchema: { type: "object", properties: { what: { type: "string" } } },
}

test("a page and an agent talk through the hub", async () => {
  const { hub, origin, stop } = await startHub()
  try {
    const q = "?t=tok&page=p1"
    const events = await openEvents(origin + "/__agent/events" + q)
    const first = await events.next((m) => m.type === "agent")
    assert.equal(first.connected, false)

    const announce = { url: "http://localhost/", title: "Home", visible: true, tools: [tool] }
    const posted = await fetch(origin + "/__agent/tools" + q, { method: "POST", body: JSON.stringify(announce) })
    assert.ok(posted.ok)

    const mcp = hub.mcpUrl(origin)
    const init = await rpc(mcp, "initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } })
    assert.equal(init.body.result.protocolVersion, "2025-03-26")
    assert.equal(init.body.result.serverInfo.name, "test")
    assert.ok(init.body.result.instructions.includes("page_read"))
    assert.ok(init.res.headers.get("mcp-session-id"))

    const connected = await events.next((m) => m.type === "agent")
    assert.equal(connected.connected, true)

    const note = await fetch(mcp, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) })
    assert.equal(note.status, 202)
    assert.equal(await note.text(), "")

    const list = await rpc(mcp, "tools/list", {}, 2)
    assert.deepEqual(list.body.result.tools.map((t) => t.name), ["page_read"])
    assert.deepEqual(list.body.result.tools[0].annotations, { readOnlyHint: true, destructiveHint: false })

    const answer = rpc(mcp, "tools/call", { name: "page_read", arguments: { what: "all" } }, 3)
    const call = await events.next((m) => m.type === "call")
    assert.equal(call.tool, "page_read")
    assert.deepEqual(call.input, { what: "all" })
    await fetch(origin + "/__agent/result?t=tok", { method: "POST", body: JSON.stringify({ id: call.id, ok: true, output: { title: "Home" } }) })
    const result = (await answer).body.result
    assert.equal(result.isError, false)
    assert.deepEqual(JSON.parse(result.content[0].text), { title: "Home" })

    const failing = rpc(mcp, "tools/call", { name: "page_read", arguments: {} }, 4)
    const call2 = await events.next((m) => m.type === "call")
    await fetch(origin + "/__agent/result?t=tok", { method: "POST", body: JSON.stringify({ id: call2.id, ok: false, error: "The person said no" }) })
    const failed = (await failing).body.result
    assert.equal(failed.isError, true)
    assert.equal(failed.content[0].text, "The person said no")

    const bearer = await rpc(origin + "/__agent/mcp", "ping", {}, 5, { Authorization: "Bearer tok" })
    assert.deepEqual(bearer.body.result, {})
    events.close()
  } finally {
    stop()
  }
})

test("a wrong token is refused", async () => {
  const { origin, stop } = await startHub()
  try {
    for (const path of ["/__agent/page.js?t=bad", "/__agent/events?page=p", "/__agent/mcp?t=bad"]) {
      const res = await fetch(origin + path)
      assert.equal(res.status, 403, path)
    }
    const bearer = await rpc(origin + "/__agent/mcp", "ping", {}, 1, { Authorization: "Bearer bad" })
    assert.equal(bearer.res.status, 403)
    const other = await fetch(origin + "/__agent/page.js?t=tok", { headers: { Origin: "http://evil.example" } })
    assert.equal(other.status, 403)
    const notOurs = await fetch(origin + "/elsewhere")
    assert.equal(notOurs.status, 404)
  } finally {
    stop()
  }
})

test("CORS lets another local port use the hub", async () => {
  const { origin, stop } = await startHub()
  try {
    const pre = await fetch(origin + "/__agent/tools?t=tok&page=p", { method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "POST" } })
    assert.equal(pre.status, 204)
    assert.equal(pre.headers.get("access-control-allow-origin"), "http://localhost:5173")
    const script = await fetch(origin + "/__agent/page.js?t=tok", { headers: { Referer: "http://localhost:5173/app" } })
    assert.equal(script.headers.get("content-type"), "text/javascript; charset=utf-8")
    const text = await script.text()
    assert.ok(text.startsWith(`window.__AGENT_CONTROL__ = {"base":"${origin}","token":"tok"`), text.slice(0, 120))
    const same = await (await fetch(origin + "/__agent/page.js?t=tok", { headers: { Referer: origin + "/" } })).text()
    assert.ok(same.startsWith('window.__AGENT_CONTROL__ = {"base":"","token":"tok"'))
  } finally {
    stop()
  }
})

test("with no page open the agent sees page_status", async () => {
  const { hub, origin, stop } = await startHub()
  try {
    const mcp = hub.mcpUrl(origin)
    const list = await rpc(mcp, "tools/list", {})
    assert.deepEqual(list.body.result.tools.map((t) => t.name), ["page_status"])
    const status = await rpc(mcp, "tools/call", { name: "page_status", arguments: {} }, 2)
    assert.ok(status.body.result.content[0].text.includes("open the app"))
    const other = await rpc(mcp, "tools/call", { name: "page_read", arguments: {} }, 3)
    assert.equal(other.body.result.isError, true)
  } finally {
    stop()
  }
})

test("a call fails when its page closes", async () => {
  const { hub, origin, stop } = await startHub()
  try {
    const events = await openEvents(origin + "/__agent/events?t=tok&page=p2")
    await fetch(origin + "/__agent/tools?t=tok&page=p2", { method: "POST", body: JSON.stringify({ url: "u", title: "T", visible: true, tools: [tool] }) })
    const answer = rpc(hub.mcpUrl(origin), "tools/call", { name: "page_read", arguments: {} })
    await events.next((m) => m.type === "call")
    events.close()
    const result = (await answer).body.result
    assert.equal(result.isError, true)
    assert.ok(result.content[0].text.includes("closed"))
  } finally {
    stop()
  }
})

test("inject adds the script tags right after <head>", () => {
  const hub = createHub({ token: "tok", extraScripts: ["/tools.ts"] })
  const html = hub.inject("<html><header></header><head lang=x><title>x</title></head></html>")
  assert.equal(html, '<html><header></header><head lang=x><script src="/__agent/page.js?t=tok"></script><script type="module" src="/tools.ts?t=tok"></script><title>x</title></head></html>')
  assert.ok(hub.inject("<p>hi</p>").startsWith('<script src="/__agent/page.js?t=tok"></script><script type="module"'))
  hub.close()
})

// Makes a tiny Vite project in a temp folder.
function tinyProject() {
  const root = mkdtempSync(join(tmpdir(), "agent-control-"))
  writeFileSync(join(root, "index.html"), '<!doctype html><html><head><title>t</title></head><body><script type="module" src="/main.js"></script></body></html>')
  writeFileSync(join(root, "main.js"), 'document.body.append("hello")\n')
  return root
}

// Reads every file under a folder as one string.
function allText(dir) {
  return readdirSync(dir).map((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? allText(path) : readFileSync(path, "utf8")
  }).join("\n")
}

test("vite build holds none of it", async () => {
  const { build } = await import("vite")
  const root = tinyProject()
  try {
    await build({ root, logLevel: "silent", configFile: false, plugins: [agentControl({ token: "tok" })], build: { outDir: join(root, "dist") } })
    const out = allText(join(root, "dist"))
    assert.ok(out.includes("hello"))
    assert.ok(!out.includes("__agent"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("vite dev serves the hub and injects its script", async () => {
  const { createServer: createViteServer } = await import("vite")
  const root = tinyProject()
  const server = await createViteServer({ root, logLevel: "silent", configFile: false, plugins: [agentControl({ token: "tok" })], server: { port: 0, host: "127.0.0.1" } })
  try {
    await server.listen()
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`
    const html = await (await fetch(origin + "/")).text()
    assert.ok(html.includes('<script src="/__agent/page.js?t=tok"></script>'), html)
    const script = await fetch(origin + "/__agent/page.js?t=tok")
    assert.equal(script.status, 200)
    assert.ok(script.headers.get("content-type").startsWith("text/javascript"))
    assert.ok((await script.text()).startsWith("window.__AGENT_CONTROL__"))
    const mcp = await rpc(origin + "/__agent/mcp?t=tok", "tools/list", {})
    assert.equal(mcp.body.result.tools[0].name, "page_status")
  } finally {
    await server.close()
    rmSync(root, { recursive: true, force: true })
  }
})
