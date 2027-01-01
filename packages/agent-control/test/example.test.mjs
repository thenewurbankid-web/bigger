// The ticket's check on the example app: an agent, through MCP only, adds a to-do, ticks one done and deletes one
// (the person is asked and presses Allow); the cursor shows; and `vite build` holds none of the package.
import { test } from "node:test"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { createServer, build } from "vite"
const { chromium } = createRequire(import.meta.url)("playwright")
const root = new URL("../example/", import.meta.url).pathname

// every file under a folder
const filesIn = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? filesIn(p) : [p] })

test("an agent completes a to-do in the example app through MCP, watched", async () => {
  const server = await createServer({ root, configFile: join(root, "vite.config.js"), logLevel: "silent", server: { port: 5290 } })
  await server.listen()
  const origin = new URL(server.resolvedUrls.local[0]).origin
  const token = readFileSync(join(root, "node_modules/.cache/agent-control/token"), "utf8").trim()
  const mcp = `${origin}/__agent/mcp?t=${token}`
  const browser = await chromium.launch()
  try {
    const page = await (await browser.newPage()).goto(origin).then((r) => r && r.request().frame().page())
    // one MCP call, as Claude Code makes it
    const call = async (name, args = {}) => {
      const r = await fetch(mcp, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })
      const j = await r.json(); const text = j.result.content[0].text
      return { error: j.result.isError, text, page: j.result.isError ? null : JSON.parse(text) }
    }
    await fetch(mcp, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } }) })
    let first; for (let i = 0; i < 50 && !(first = await call("page_read")).page?.elements; i++) await new Promise((r) => setTimeout(r, 200))
    assert.ok(first.page.elements.some((e) => e.label === "Done: Water the plants"))
    const added = await call("form_add_todo", { title: "Buy bread" })
    assert.ok(added.page.text.includes("Buy bread"))
    const box = added.page.elements.find((e) => e.label === "Done: Water the plants")
    const ticked = await call("page_click", { ref: box.ref })
    assert.equal(ticked.page.elements.find((e) => e.label === "Done: Water the plants").checked, true)
    assert.equal(await page.locator("#agent-control-overlay").count(), 1)
    // the delete asks the person; they press Allow
    const del = ticked.page.elements.find((e) => e.label === "Delete Read chapter 2")
    assert.equal(del.effect, "consequential")
    const deleting = call("page_click", { ref: del.ref })
    await page.locator("#agent-control-allow").click({ timeout: 10000 })
    const deleted = await deleting
    assert.ok(!deleted.page.text.includes("Read chapter 2"))
  } finally { await browser.close(); await server.close() }
})

test("the example's production build contains none of the package", async () => {
  await build({ root, configFile: join(root, "vite.config.js"), logLevel: "silent" })
  for (const f of filesIn(join(root, "dist"))) {
    const s = readFileSync(f, "utf8")
    for (const mark of ["__agent", "agentControl", "agent-control-overlay", "__AGENT_CONTROL__"]) assert.ok(!s.includes(mark), f + " holds " + mark)
  }
})
