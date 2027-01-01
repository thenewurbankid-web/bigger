// Checks the overlay in a real browser: the badge, the ghost cursor, and the Allow/Deny question.
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import { mkdirSync } from "node:fs"
import { build } from "esbuild"

const require = createRequire(import.meta.url)
const { chromium } = require("playwright")
const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Demo</title>
<style>body{margin:0;font:16px system-ui;background:#f6f7f9;color:#222}
main{max-width:520px;margin:48px auto;padding:24px;background:#fff;border-radius:12px;box-shadow:0 2px 10px rgba(0,0,0,.06)}
button{font:inherit;padding:8px 16px;border-radius:8px;border:1px solid #ccc;background:#fff}
input{font:inherit;padding:8px;border:1px solid #ccc;border-radius:8px;width:100%;box-sizing:border-box;margin:12px 0}</style></head>
<body><main><h1>Notes</h1><p>Write a note and save it.</p><input id="note" value="Buy milk">
<button id="save">Save note</button> <button id="clear">Clear</button></main></body></html>`

let browser, code
before(async () => {
  const out = await build({ entryPoints: [join(root, "src/page/overlay.ts")], bundle: true, format: "iife", globalName: "O", write: false })
  code = out.outputFiles[0].text
  browser = await chromium.launch()
})
after(async () => { await browser?.close() })

// Opens the demo page with the overlay loaded as window.ov.
async function open(options = {}) {
  const page = await browser.newPage(options)
  await page.setContent(PAGE)
  await page.addScriptTag({ content: code })
  await page.evaluate(() => { window.ov = window.O.createOverlay() })
  return page
}

// Reads text and boxes from inside the overlay's shadow root.
function inside(page, selector, what) {
  return page.evaluate(([s, w]) => {
    const el = document.getElementById("agent-control-overlay")?.shadowRoot?.querySelector(s)
    if (!el) return null
    if (w === "box") { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }
    if (w === "hidden") return el.hidden
    return el.textContent
  }, [selector, what])
}

test("setAgent shows the badge with the name and what it is doing", async () => {
  const page = await open()
  assert.equal(await page.evaluate(() => document.getElementById("agent-control-overlay")), null, "nothing drawn before use")
  await page.evaluate(() => ov.setAgent(true, "Claude"))
  assert.equal(await inside(page, ".badge", "hidden"), false)
  assert.equal(await inside(page, ".badge .text", "text"), "Claude is connected")
  await page.evaluate(() => ov.doing("typing"))
  assert.equal(await inside(page, ".badge .text", "text"), "Claude is connected · typing")
  const host = await page.evaluate(() => { const h = document.getElementById("agent-control-overlay"); return [h.parentNode === document.documentElement, h.hasAttribute("data-agent-ignore")] })
  assert.deepEqual(host, [true, true])
  await page.evaluate(() => ov.setAgent(false, "Claude"))
  assert.equal(await inside(page, ".badge", "hidden"), true)
  await page.close()
})

test("pointAt glides the cursor to the button and labels it", async () => {
  const page = await open()
  await page.evaluate(() => ov.setAgent(true, "Claude"))
  const took = await page.evaluate(async () => { const t = Date.now(); await ov.pointAt(document.getElementById("save"), "saving", "save my note"); return Date.now() - t })
  assert.ok(took >= 550, "waits so the person sees it: " + took)
  const button = await page.locator("#save").boundingBox()
  const tip = await inside(page, ".cursor", "box")
  const wantX = button.x + Math.min(button.width / 2, 48), wantY = button.y + button.height / 2
  assert.ok(Math.abs(tip.x - wantX) < 3 && Math.abs(tip.y - wantY) < 3, `cursor at ${tip.x},${tip.y}, want ${wantX},${wantY}`)
  assert.equal(await inside(page, ".label", "text"), "Claude: saving\u201csave my note\u201d")
  const ring = await inside(page, ".ring", "box")
  assert.ok(ring.x < button.x && ring.x + ring.w > button.x + button.width, "ring goes around the button")
  await page.evaluate(() => ov.finished(false, "no such note"))
  assert.equal(await inside(page, ".badge .doing", "text"), " · could not: no such note")
  await page.waitForTimeout(1400)
  assert.equal(await inside(page, ".cursor", "hidden"), true, "cursor fades after finishing")
  await page.close()
})

test("pointAt scrolls an off-screen element into view", async () => {
  const page = await open()
  await page.evaluate(() => { const s = document.createElement("div"); s.style.height = "3000px"; document.body.prepend(s) })
  await page.evaluate(() => ov.pointAt(document.getElementById("clear"), "clearing"))
  const box = await page.locator("#clear").boundingBox()
  const h = await page.evaluate(() => innerHeight)
  assert.ok(box.y > 0 && box.y < h, "button is on screen")
  await page.close()
})

test("ask resolves true on Allow, false on Deny and on Escape", async () => {
  const page = await open()
  await page.evaluate(() => { window.answer = ov.ask("Delete the note?") })
  const focused = await page.evaluate(() => document.getElementById("agent-control-overlay").shadowRoot.activeElement?.id)
  assert.equal(focused, "agent-control-deny")
  await page.locator("#agent-control-allow").click()
  assert.equal(await page.evaluate(() => window.answer), true)
  assert.equal(await inside(page, ".card", "text"), null, "card is gone")

  await page.evaluate(() => { window.answer = ov.ask("Delete the note?") })
  await page.locator("#agent-control-deny").click()
  assert.equal(await page.evaluate(() => window.answer), false)

  await page.evaluate(() => { window.answer = ov.ask("Delete the note?") })
  await page.keyboard.press("Escape")
  assert.equal(await page.evaluate(() => window.answer), false)
  await page.close()
})

test("screenshot: badge, cursor on a button, and a question", async () => {
  for (const [name, viewport] of [["overlay", { width: 800, height: 520 }], ["overlay-phone", { width: 375, height: 640 }]]) {
    const page = await open({ viewport, deviceScaleFactor: 2 })
    await page.evaluate(async () => {
      ov.setAgent(true, "Claude")
      ov.doing("saving your note")
      await ov.pointAt(document.getElementById("save"), "Save note", "save this for me")
      window.answer = ov.ask("Save this note? It will replace the one you have.")
    })
    mkdirSync(join(root, "test/shots"), { recursive: true })
    await page.screenshot({ path: join(root, `test/shots/${name}.png`) })
    await page.close()
  }
})
