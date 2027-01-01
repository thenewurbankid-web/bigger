// The badge ("Claude is connected · typing") and the ghost cursor with its label, plus the Allow/Deny question.
// Everything is drawn in one shadow root, so the app's styles can't touch it and it can't touch the app.
import type { Overlay } from "../contract"

const GLIDE_MS = 450
const POINT_MS = 600
const KEEP_MS = 900
const ERROR_MS = 4000

const STYLE = `
:host { all: initial; }
* { box-sizing: border-box; }
.layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;
  font: 13px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #fff; }
.pill { background: rgba(27,28,32,.88); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  border: 1px solid rgba(255,255,255,.12); box-shadow: 0 6px 24px rgba(0,0,0,.28); }
.badge { position: fixed; left: 12px; bottom: 12px; display: flex; align-items: center; gap: 8px;
  max-width: calc(100vw - 24px); padding: 7px 13px 7px 11px; border-radius: 999px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.badge[hidden], .cursor[hidden], .ring[hidden], .card[hidden] { display: none; }
.badge .text { overflow: hidden; text-overflow: ellipsis; }
.badge .doing { color: rgba(255,255,255,.72); }
.dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: #8b5cf6;
  box-shadow: 0 0 0 0 rgba(139,92,246,.6); animation: pulse 1.6s ease-out infinite; }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(139,92,246,.6); } 100% { box-shadow: 0 0 0 8px rgba(139,92,246,0); } }
.cursor { position: fixed; left: 0; top: 0; width: 0; height: 0; opacity: 1;
  transition: transform ${GLIDE_MS}ms cubic-bezier(.3,.7,.2,1), opacity .3s ease; will-change: transform; }
.cursor.gone, .ring.gone { opacity: 0; }
.cursor svg { position: absolute; left: -2px; top: -2px; width: 22px; height: 26px;
  filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
.label { position: absolute; left: 16px; top: 22px; width: max-content;
  max-width: min(280px, calc(100vw - 40px)); padding: 6px 10px; border-radius: 10px;
  background: #8b5cf6; color: #fff; font-weight: 600; box-shadow: 0 4px 14px rgba(76,29,149,.35); }
.label.flip { left: auto; right: 6px; }
.label.up { top: auto; bottom: 8px; }
.said { display: block; margin-top: 2px; font-weight: 400; font-style: italic; color: rgba(255,255,255,.88); }
.said[hidden] { display: none; }
.ring { position: fixed; left: 0; top: 0; border-radius: 10px; border: 2px solid rgba(139,92,246,.9);
  box-shadow: 0 0 0 4px rgba(139,92,246,.18), 0 0 18px rgba(139,92,246,.35);
  transition: opacity .3s ease; }
.card { position: fixed; left: 50%; bottom: 60px; transform: translateX(-50%); pointer-events: auto;
  width: 340px; max-width: calc(100vw - 24px); padding: 14px 14px 12px; border-radius: 14px; }
.card.top { bottom: auto; top: 16px; }
.card .q { margin: 0 0 12px; font-size: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
.card .who { display: block; margin-bottom: 4px; font-size: 12px; color: #c4b5fd; font-weight: 600; }
.row { display: flex; gap: 8px; justify-content: flex-end; }
button { font: inherit; font-weight: 600; min-height: 36px; padding: 0 16px; border-radius: 9px; cursor: pointer;
  border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.08); color: #fff; touch-action: manipulation; }
button:hover { background: rgba(255,255,255,.14); }
button.allow { background: #8b5cf6; border-color: #8b5cf6; }
button.allow:hover { background: #7c3aed; }
button:focus-visible { outline: 2px solid rgba(196,181,253,.8); outline-offset: 1px; }
@media (prefers-reduced-motion: reduce) {
  .cursor { transition: opacity .2s ease; }
  .dot { animation: none; }
}
`

const ARROW = `<svg viewBox="0 0 22 26" aria-hidden="true"><path d="M2 2 L2 21 L7.2 16.4 L10.6 24 L14 22.5 L10.7 15 L18 15 Z"
 fill="#8b5cf6" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`

// Waits a number of milliseconds.
function wait(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms))
}

// True when the person asked their system for less motion.
function lessMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
}

// Makes an element with a class, inside a parent.
function make(parent: Node, tag: string, className: string): HTMLElement {
  const el = document.createElement(tag)
  if (className) el.className = className
  parent.appendChild(el)
  return el
}

// True when two shown elements cover some of the same screen.
function overlaps(a: HTMLElement, b: HTMLElement): boolean {
  if (!a.getClientRects().length || !b.getClientRects().length) return false
  const r = a.getBoundingClientRect()
  const o = b.getBoundingClientRect()
  return r.left < o.right && o.left < r.right && r.top < o.bottom && o.top < r.bottom
}

// Builds the overlay; nothing is drawn until it is first used.
export function createOverlay(): Overlay {
  let parts: ReturnType<typeof build> | undefined
  let agent = ""
  let connected = false
  let doingText = ""
  let doingToken = 0
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  let asking: Promise<unknown> = Promise.resolve()

  // Draws the host element, its shadow root and every part, once.
  function build() {
    const host = document.createElement("div")
    host.id = "agent-control-overlay"
    host.setAttribute("data-agent-ignore", "")
    const root = host.attachShadow({ mode: "open" })
    make(root, "style", "").textContent = STYLE
    const layer = make(root, "div", "layer")
    const ring = make(layer, "div", "ring gone")
    ring.hidden = true
    const cursor = make(layer, "div", "cursor gone")
    cursor.hidden = true
    cursor.innerHTML = ARROW
    const label = make(cursor, "div", "label")
    const labelText = make(label, "span", "")
    const said = make(label, "span", "said")
    const badge = make(layer, "div", "badge pill")
    badge.hidden = true
    badge.setAttribute("role", "status")
    make(badge, "span", "dot")
    const badgeText = make(badge, "span", "text")
    const badgeName = make(badgeText, "span", "")
    const badgeDoing = make(badgeText, "span", "doing")
    document.documentElement.appendChild(host)
    return { host, root, layer, ring, cursor, label, labelText, said, badge, badgeName, badgeDoing, x: -1, y: -1 }
  }

  // The drawn parts, made on first use (and again if the app removed the host).
  function ui() {
    if (!parts) parts = build()
    if (!parts.host.isConnected) document.documentElement.appendChild(parts.host)
    return parts
  }

  // Writes the badge's words from the agent's name and what it is doing.
  function drawBadge() {
    const p = ui()
    p.badge.hidden = !connected
    p.badgeName.textContent = agent + " is connected"
    p.badgeDoing.textContent = doingText ? " · " + doingText : ""
  }

  // Hides the cursor and ring at once.
  function hideCursor() {
    const p = ui()
    if (hideTimer) clearTimeout(hideTimer)
    hideTimer = undefined
    p.cursor.classList.add("gone")
    p.ring.classList.add("gone")
    p.cursor.hidden = true
    p.ring.hidden = true
    p.x = -1
  }

  // Fades the cursor and ring out, then hides them.
  function fadeCursor() {
    const p = ui()
    p.cursor.classList.add("gone")
    p.ring.classList.add("gone")
    hideTimer = setTimeout(hideCursor, 350)
  }

  // Shows the agent as connected (with its name) or gone.
  function setAgent(isConnected: boolean, name: string) {
    connected = isConnected
    if (name) agent = name
    if (!isConnected) {
      doingText = ""
      hideCursor()
    }
    drawBadge()
  }

  // Sets the short "what I'm doing" words on the badge.
  function doing(text: string) {
    doingToken++
    doingText = text
    drawBadge()
  }

  // Scrolls to an element if needed, glides the cursor to it, rings it, and waits so the person sees it.
  async function pointAt(element: Element, label: string, said?: string) {
    const start = Date.now()
    const p = ui()
    if (hideTimer) clearTimeout(hideTimer)
    hideTimer = undefined
    let rect = element.getBoundingClientRect()
    const off = rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth
    if (off) {
      element.scrollIntoView({ block: "center", inline: "center", behavior: "auto" })
      rect = element.getBoundingClientRect()
    }
    const x = Math.round(rect.left + Math.min(rect.width / 2, 48))
    const y = Math.round(rect.top + rect.height / 2)

    p.labelText.textContent = (agent || "Agent") + ": " + label
    p.said.hidden = !said
    p.said.textContent = said ? "\u201c" + said + "\u201d" : ""
    p.label.classList.toggle("flip", x > innerWidth / 2)
    p.label.classList.toggle("up", y > innerHeight - 90)

    if (p.cursor.hidden || p.x < 0) {
      // Comes in from just above the badge, without gliding across from nowhere.
      const fromX = lessMotion() ? x : Math.min(48, innerWidth / 2)
      const fromY = lessMotion() ? y : innerHeight - 64
      p.cursor.style.transition = "none"
      p.cursor.style.transform = `translate(${fromX}px, ${fromY}px)`
      p.cursor.hidden = false
      void p.cursor.getBoundingClientRect()
      p.cursor.style.transition = ""
    }
    p.cursor.classList.remove("gone")
    p.cursor.style.transform = `translate(${x}px, ${y}px)`
    p.x = x
    p.y = y

    const pad = 4
    p.ring.style.left = rect.left - pad + "px"
    p.ring.style.top = rect.top - pad + "px"
    p.ring.style.width = rect.width + pad * 2 + "px"
    p.ring.style.height = rect.height + pad * 2 + "px"
    p.ring.hidden = false
    p.ring.classList.remove("gone")

    await wait(Math.max(0, POINT_MS - (Date.now() - start)))
  }

  // Keeps the cursor a moment after an action, then fades it; shows what went wrong if it failed.
  function finished(ok: boolean, error?: string) {
    if (hideTimer) clearTimeout(hideTimer)
    hideTimer = setTimeout(fadeCursor, KEEP_MS)
    if (ok) return
    doing("could not: " + (error || "something went wrong"))
    const mine = doingToken
    setTimeout(() => {
      if (mine === doingToken) doing("")
    }, ERROR_MS)
  }

  // Shows one question card and resolves true on Allow, false on Deny or Escape.
  function showQuestion(question: string): Promise<boolean> {
    const p = ui()
    return new Promise((answer) => {
      const card = make(p.layer, "div", "card pill")
      card.setAttribute("role", "dialog")
      card.setAttribute("aria-modal", "false")
      card.setAttribute("aria-label", (agent || "Agent") + " asks")
      const q = make(card, "p", "q")
      make(q, "span", "who").textContent = (agent || "Agent") + " asks"
      q.appendChild(document.createTextNode(question))
      const row = make(card, "div", "row")
      const deny = make(row, "button", "deny")
      deny.id = "agent-control-deny"
      deny.setAttribute("type", "button")
      deny.textContent = "Deny"
      const allow = make(row, "button", "allow")
      allow.id = "agent-control-allow"
      allow.setAttribute("type", "button")
      allow.textContent = "Allow"

      // Closes the card and gives the answer.
      const close = (yes: boolean) => {
        document.removeEventListener("keydown", onKey, true)
        card.remove()
        answer(yes)
      }
      // Escape means Deny.
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== "Escape") return
        event.preventDefault()
        event.stopPropagation()
        close(false)
      }
      allow.addEventListener("click", () => close(true))
      deny.addEventListener("click", () => close(false))
      document.addEventListener("keydown", onKey, true)
      if (overlaps(card, p.label) || overlaps(card, p.ring)) card.classList.add("top")
      if (overlaps(card, p.label) || overlaps(card, p.ring)) card.classList.remove("top")
      deny.focus({ preventScroll: true })
    })
  }

  // Asks the person; questions wait their turn so only one card shows at a time.
  function ask(question: string): Promise<boolean> {
    const next = asking.then(() => showQuestion(question))
    asking = next.catch(() => false)
    return next
  }

  return { setAgent, pointAt, doing, finished, ask }
}
