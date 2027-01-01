// Checks the page runtime (dist/page.js) in Chromium: the scan, effects, built-in tools, form tools, WebMCP and the hub client.
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"

const { chromium } = createRequire(import.meta.url)("playwright")
const runtime = readFileSync(new URL("../dist/page.js", import.meta.url), "utf8")

const app = `<!doctype html><title>Notes</title>
<h1>My notes</h1>
<button id="save">Save</button>
<button id="del" onclick="window.deleted = true">Delete note</button>
<button data-agent-effect="none">Show more</button>
<a href="#about">About us</a>
<label for="q">Search</label><input id="q">
<input id="typed" placeholder="Your name" oninput="window.inputs = (window.inputs || 0) + 1">
<div data-agent-ignore><button>Hidden from agent</button></div>
<button style="display:none">Invisible</button>
<button disabled>Off</button>
<form id="sign-up" onsubmit="event.preventDefault(); window.sent = Object.fromEntries(new FormData(this)); window.sent.agree = this.agree.checked">
  <input name="email" required aria-label="Email">
  <label><input type="checkbox" name="agree"> I agree</label>
  <select name="plan"><option value="free">Free</option><option value="pro">Pro</option></select>
  <button type="submit">Join</button>
</form>`

// A pretend hub: serves the page and the runtime, keeps announces and results, and can send a call.
const announces = []
const results = []
let stream = null
const server = createServer((req, res) => {
  const path = req.url.split("?")[0]
  if (path === "/") {
    res.setHeader("content-type", "text/html")
    const config = `<script>window.__AGENT_CONTROL__ = { base: "", token: "x", agentName: "Claude" }
      window.registered = []
      window.toolManager = { registerTool(t) { window.registered.push(t); return Promise.resolve() } }</script>`
    return res.end(config + app + `<script type="module" src="/page.js"></script>`)
  }
  if (path === "/page.js") {
    res.setHeader("content-type", "text/javascript")
    return res.end(runtime)
  }
  if (path === "/__agent/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" })
    res.write(": hi\n\n")
    stream = res
    return
  }
  let body = ""
  req.on("data", (chunk) => (body += chunk))
  req.on("end", () => {
    if (path === "/__agent/tools") announces.push(JSON.parse(body))
    if (path === "/__agent/result") results.push(JSON.parse(body))
    res.end("{}")
  })
})

let browser, page
before(async () => {
  await new Promise((done) => server.listen(0, "127.0.0.1", done))
  browser = await chromium.launch()
  page = await browser.newPage()
  await page.goto("http://127.0.0.1:" + server.address().port + "/")
  await page.waitForFunction(() => window.agentControl)
})
after(async () => {
  await browser?.close()
  stream?.end()
  server.closeAllConnections?.()
  server.close()
})

/** Calls a tool the way the browser's own agent would, through the fake window.toolManager. */
function viaWebMcp(name, input) {
  return page.evaluate(async ([name, input]) => {
    const tools = window.registered.filter((t) => t.name === name)
    try {
      return { ok: true, output: await tools[tools.length - 1].execute(input, { signal: new AbortController().signal }) }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  }, [name, input])
}

test("the scan finds buttons, links, text boxes and forms with labels and refs, and skips ignored, hidden and disabled ones", async () => {
  const snap = await page.evaluate(() => window.agentControl.readPage())
  assert.equal(snap.title, "Notes")
  assert.ok(snap.text.includes("My notes"))
  const find = (label) => snap.elements.find((e) => e.label === label)
  assert.equal(find("Save").kind, "button")
  assert.equal(find("About us").kind, "link")
  assert.ok(find("About us").href.endsWith("#about"))
  assert.equal(find("Search").kind, "text")
  assert.equal(find("Your name").kind, "text")
  assert.equal(find("Email").kind, "text")
  assert.equal(find("I agree").kind, "checkbox")
  assert.deepEqual(snap.elements.find((e) => e.kind === "choice").options, ["Free", "Pro"])
  assert.ok(snap.elements.some((e) => e.kind === "form"))
  for (const e of snap.elements) assert.ok(e.ref.startsWith("e"), "every element has a ref")
  for (const gone of ["Hidden from agent", "Invisible", "Off"]) assert.equal(find(gone), undefined, gone)
  const again = await page.evaluate(() => window.agentControl.readPage())
  assert.deepEqual(again.elements.map((e) => e.ref), snap.elements.map((e) => e.ref), "refs stay the same across scans")
})

test("a Delete button is consequential; data-agent-effect wins; links read only", async () => {
  const snap = await page.evaluate(() => window.agentControl.readPage())
  const find = (label) => snap.elements.find((e) => e.label === label)
  assert.equal(find("Delete note").effect, "consequential")
  assert.equal(find("Save").effect, "modifies")
  assert.equal(find("Show more").effect, "none")
  assert.equal(find("About us").effect, "none")
})

test("page_type fills an input letter by letter with input events", async () => {
  const snap = await page.evaluate(() => window.agentControl.readPage())
  const ref = snap.elements.find((e) => e.label === "Your name").ref
  const result = await viaWebMcp("page_type", { ref, text: "Ada" })
  assert.equal(result.ok, true, result.error)
  assert.equal(await page.inputValue("#typed"), "Ada")
  assert.ok((await page.evaluate(() => window.inputs)) >= 3)
  assert.equal(result.output.elements.find((e) => e.ref === ref).value, "Ada", "returns the page after typing")
})

test("a form becomes its own tool with a schema from its named fields, and fills and sends", async () => {
  const tools = await page.evaluate(() => window.agentControl.tools())
  const form = tools.find((t) => t.name === "form_sign_up")
  assert.ok(form, "form_sign_up is offered: " + tools.map((t) => t.name).join(", "))
  assert.deepEqual(form.inputSchema, {
    type: "object",
    properties: {
      email: { type: "string", description: "Email" },
      agree: { type: "boolean", description: "I agree" },
      plan: { type: "string", description: "plan", enum: ["free", "pro"] },
    },
    required: ["email"],
  })
  for (const name of ["page_read", "page_click", "page_type", "page_choose", "page_open_link"]) assert.ok(tools.some((t) => t.name === name), name)
  const result = await viaWebMcp("form_sign_up", { email: "someone at example", agree: true, plan: "pro" })
  assert.equal(result.ok, true, result.error)
  assert.deepEqual(await page.evaluate(() => window.sent), { email: "someone at example", plan: "pro", agree: true })
})

test("a consequential click asks the person: Deny stops it, Allow does it", async () => {
  const snap = await page.evaluate(() => window.agentControl.readPage())
  const ref = snap.elements.find((e) => e.label === "Delete note").ref
  let answer = viaWebMcp("page_click", { ref })
  await page.locator("#agent-control-deny").click()
  answer = await answer
  assert.equal(answer.ok, false)
  assert.ok(answer.error.startsWith("The person said no"), answer.error)
  assert.equal(await page.evaluate(() => window.deleted), undefined)
  answer = viaWebMcp("page_click", { ref })
  await page.locator("#agent-control-allow").click()
  answer = await answer
  assert.equal(answer.ok, true, answer.error)
  assert.equal(await page.evaluate(() => window.deleted), true)
})

test("an app's own tool is listed, offered again to WebMCP, and runs", async () => {
  await page.evaluate(() => window.agentControl.defineTool({
    name: "notes_count", description: "How many notes", inputSchema: { type: "object", properties: {} }, effect: "none",
    run: async (input, context) => ({ count: 3, title: context.readPage().title }),
  }))
  assert.ok((await page.evaluate(() => window.agentControl.tools())).some((t) => t.name === "notes_count"))
  await page.waitForFunction(() => window.registered.some((t) => t.name === "notes_count"))
  const reg = await page.evaluate(() => window.registered.find((t) => t.name === "notes_count").naturalLanguageProperties)
  assert.equal(reg.annotations.effectHint, "none")
  assert.deepEqual((await viaWebMcp("notes_count", {})).output, { count: 3, title: "Notes" })
})

test("the client announces tools to the hub, shows the agent, runs a call and posts the result", async () => {
  await page.waitForFunction(() => true)
  for (let i = 0; i < 50 && (!stream || announces.length === 0); i++) await new Promise((r) => setTimeout(r, 100))
  assert.ok(announces.length > 0, "announced")
  const last = announces[announces.length - 1]
  assert.equal(last.title, "Notes")
  assert.equal(last.visible, true)
  assert.ok(last.tools.some((t) => t.name === "page_read"))
  stream.write("data: " + JSON.stringify({ type: "agent", connected: true, name: "Claude" }) + "\n\n")
  stream.write("data: " + JSON.stringify({ type: "call", id: 7, tool: "page_read", input: {} }) + "\n\n")
  for (let i = 0; i < 50 && results.length === 0; i++) await new Promise((r) => setTimeout(r, 100))
  assert.equal(results[0].id, 7)
  assert.equal(results[0].ok, true)
  assert.equal(results[0].output.title, "Notes")
})
