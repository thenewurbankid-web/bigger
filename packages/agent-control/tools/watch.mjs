// Opens a page in Chromium the way a person would watch it, and saves a frame every 400 ms to <frames dir>.
// Use: node tools/watch.mjs <url> <frames dir> [width] [height]
import { createRequire } from "node:module"
const { chromium } = createRequire(import.meta.url)("playwright")
import { mkdirSync } from "node:fs"
const [url, dir, w = "900", h = "640"] = process.argv.slice(2)
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 })
page.on("console", (m) => console.log("[page]", m.text()))
await page.goto(url)
console.log("watching", url)
let n = 0
for (;;) { await page.screenshot({ path: `${dir}/f${String(n++).padStart(4, "0")}.png` }).catch(() => {}); await new Promise((r) => setTimeout(r, 400)) }
