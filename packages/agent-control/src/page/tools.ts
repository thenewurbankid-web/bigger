// The tools a page offers: built-in ones (read, click, type, choose, open a link), one per form, and the app's own.
import type { ToolDefinition, ToolInfo, ToolContext, Overlay, CallResult, ToolEffect, InputSchema } from "../contract"
import { elementOf, effectOf, isIgnored, kindOf, labelOf, readPage, refOf, scanElements } from "./scan"

export interface Registry {
  define(tool: ToolDefinition): void
  list(): ToolInfo[]
  /** Runs a tool with the cursor shown; asks the person first when its effect is consequential. */
  call(id: number, name: string, input: Record<string, unknown>, signal: AbortSignal): Promise<CallResult>
  /** Fires when the list of tools changes (the DOM changed or an app defined one). */
  onChange(listener: () => void): void
}

/** A tool as the registry runs it: its info, the element it acts on (if any), and its code. */
interface Runnable {
  info: ToolInfo
  target(input: Record<string, unknown>): Element | null
  what(input: Record<string, unknown>): string
  run(input: Record<string, unknown>, context: ToolContext): Promise<unknown>
}

const TYPE_DELAY_MS = 25
const SETTLE_MS = 300
const CHANGE_DEBOUNCE_MS = 300
const REF = { type: "string", description: "The element's ref from page_read, e.g. e12." }

export function createRegistry(overlay: Overlay, options: { scan: boolean; agentName?: string }): Registry {
  const appTools = new Map<string, ToolDefinition>()
  const listeners: (() => void)[] = []
  let lastList = ""
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Every tool the page offers now, with its code. */
  function runnables(): Runnable[] {
    const all: Runnable[] = options.scan ? [...builtIns(), ...formTools()] : []
    for (const tool of appTools.values()) all.push(appRunnable(tool))
    return all
  }

  /** The tool list, without code. */
  function list(): ToolInfo[] {
    return runnables().map((r) => r.info)
  }

  /** Tells the listeners, once things are quiet, if the tool list really changed. */
  function changed(): void {
    clearTimeout(timer)
    timer = setTimeout(() => {
      const now = JSON.stringify(list())
      if (now === lastList) return
      lastList = now
      for (const listener of listeners) listener()
    }, CHANGE_DEBOUNCE_MS)
  }

  /** Runs one call, with the cursor, the question and the badge. */
  async function call(id: number, name: string, input: Record<string, unknown>, signal: AbortSignal): Promise<CallResult> {
    const tool = runnables().find((r) => r.info.name === name)
    if (!tool) return { id, ok: false, error: "No tool named " + name + " on this page now." }
    const args = input || {}
    try {
      const target = tool.target(args)
      const effect: ToolEffect = target && tool.info.name.startsWith("page_") ? effectOf(target) : tool.info.effect
      const what = tool.what(args)
      overlay.doing(what)
      if (target) await overlay.pointAt(target, labelOf(target) || what)
      if (effect === "consequential") {
        const agent = options.agentName || "The agent"
        const allowed = await overlay.ask(agent + " wants to " + what + ". Allow?")
        if (!allowed) {
          const error = "The person said no: " + what
          overlay.finished(false, error)
          return { id, ok: false, error }
        }
      }
      if (signal.aborted) throw new Error("The call was cancelled.")
      const output = await tool.run(args, contextFor(overlay, signal))
      overlay.finished(true)
      return { id, ok: true, output: output === undefined ? null : output }
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e)
      overlay.finished(false, error)
      return { id, ok: false, error }
    }
  }

  if (options.scan && typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
    new MutationObserver(changed).observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true })
  }
  lastList = JSON.stringify(list())

  return {
    define(tool) {
      appTools.set(tool.name, tool)
      changed()
    },
    list,
    call,
    onChange(listener) {
      listeners.push(listener)
    },
  }
}

/** The ToolContext a tool runs with. */
export function contextFor(overlay: Overlay, signal: AbortSignal): ToolContext {
  /** Moves the cursor to an element or selector. */
  async function point(target: Element | string, label: string, said?: string): Promise<Element> {
    const el = resolve(target)
    await overlay.pointAt(el, label, said)
    return el
  }
  return {
    point,
    async click(target, label) {
      const el = await point(target, label || labelOf(resolve(target)))
      pressElement(el)
    },
    async type(target, text) {
      const el = await point(target, labelOf(resolve(target)))
      await typeInto(el, text, signal)
    },
    ask: (question) => overlay.ask(question),
    readPage,
    signal,
  }
}

/** The built-in tools that work by ref. */
function builtIns(): Runnable[] {
  return [
    {
      info: tool("page_read", "Read the page: its address, title, text, and every button, link, text box, checkbox, choice and form with a ref the other page_ tools take.", {}, [], "none"),
      target: () => null,
      what: () => "read the page",
      run: async () => readPage(),
    },
    {
      info: tool("page_click", "Click a button, link or checkbox by its ref. Returns the page after the click.", { ref: REF }, ["ref"], "modifies"),
      target: (input) => byRef(input),
      what: (input) => "click " + quoted(byRef(input)),
      async run(input) {
        const el = byRef(input)
        if (kindOf(el) === "link") return openLater(el)
        pressElement(el)
        return settled()
      },
    },
    {
      info: tool("page_type", "Type text into a text box by its ref (what it held is replaced). Set submit to press Enter after.", {
        ref: REF,
        text: { type: "string", description: "What to type." },
        submit: { type: "boolean", description: "Press Enter (send the form) after typing." },
      }, ["ref", "text"], "modifies"),
      target: (input) => byRef(input),
      what: (input) => "type in " + quoted(byRef(input)) + (input.submit ? " and send it" : ""),
      async run(input, context) {
        const el = byRef(input)
        await typeInto(el, String(input.text ?? ""), context.signal)
        if (input.submit === true) pressEnter(el)
        return settled()
      },
    },
    {
      info: tool("page_choose", "Pick an option in a choice (select) by its ref, by the option's value or its label.", {
        ref: REF,
        value: { type: "string", description: "The option's value or label." },
      }, ["ref", "value"], "modifies"),
      target: (input) => byRef(input),
      what: (input) => "choose " + JSON.stringify(String(input.value ?? "")) + " in " + quoted(byRef(input)),
      async run(input) {
        chooseOption(byRef(input), String(input.value ?? ""))
        return settled()
      },
    },
    {
      info: tool("page_open_link", "Open a link by its ref.", { ref: REF }, ["ref"], "none"),
      target: (input) => byRef(input),
      what: (input) => "open the link " + quoted(byRef(input)),
      run: async (input) => openLater(byRef(input)),
    },
  ]
}

/** One tool per visible form that has named fields. */
function formTools(): Runnable[] {
  const tools: Runnable[] = []
  const used = new Set<string>()
  for (const found of scanElements(document)) {
    if (found.kind !== "form") continue
    const form = elementOf(found.ref) as HTMLFormElement | null
    if (!form) continue
    const fields = namedFields(form)
    if (fields.length === 0) continue
    const base = "form_" + (slug(form.getAttribute("data-agent-tool") || form.id || form.getAttribute("name") || form.getAttribute("aria-label") || found.label) || found.ref)
    let name = base
    for (let n = 2; used.has(name); n++) name = base + "_" + n
    used.add(name)
    const schema = formSchema(form, fields)
    const label = found.label || name
    tools.push({
      info: { name, description: "Fill in and send the form " + JSON.stringify(label) + ".", inputSchema: schema, effect: found.effect },
      target: () => form,
      what: () => "fill in and send the form " + JSON.stringify(label),
      run: (input, context) => fillAndSend(form, input, context),
    })
  }
  return tools
}

/** The form's fields that have a name and something to fill. */
function namedFields(form: HTMLFormElement): HTMLElement[] {
  return Array.from(form.elements).filter((el) => {
    const name = el.getAttribute("name")
    if (!name || isIgnored(el)) return false
    const kind = kindOf(el)
    return kind === "text" || kind === "checkbox" || kind === "choice"
  }) as HTMLElement[]
}

/** The input schema of a form, from its named fields. */
function formSchema(form: HTMLFormElement, fields: HTMLElement[]): InputSchema {
  const properties: InputSchema["properties"] = {}
  const required: string[] = []
  for (const el of fields) {
    const name = el.getAttribute("name") as string
    const description = labelOf(el) || undefined
    const type = (el.getAttribute("type") || "").toLowerCase()
    if (type === "radio") {
      const values = radiosOf(form, name).map((r) => r.value)
      properties[name] = { type: "string", description, enum: values }
    } else if (type === "checkbox") {
      properties[name] = { type: "boolean", description }
    } else if (el.tagName.toLowerCase() === "select") {
      properties[name] = { type: "string", description, enum: Array.from((el as HTMLSelectElement).options).map((o) => o.value) }
    } else {
      properties[name] = { type: "string", description }
    }
    if ((el as HTMLInputElement).required && !required.includes(name)) required.push(name)
  }
  const schema: InputSchema = { type: "object", properties }
  if (required.length) schema.required = required
  return schema
}

/** Fills a form's fields from the input, then sends it. */
async function fillAndSend(form: HTMLFormElement, input: Record<string, unknown>, context: ToolContext): Promise<unknown> {
  for (const name of Object.keys(input)) {
    const value = input[name]
    const radios = radiosOf(form, name)
    const field = namedFields(form).find((el) => el.getAttribute("name") === name)
    if (!field) throw new Error("The form has no field named " + name + ".")
    const type = (field.getAttribute("type") || "").toLowerCase()
    if (type === "radio") {
      const radio = radios.find((r) => r.value === String(value))
      if (!radio) throw new Error("No choice " + JSON.stringify(value) + " for " + name + ".")
      if (!radio.checked) await context.click(radio)
    } else if (type === "checkbox") {
      if ((field as HTMLInputElement).checked !== Boolean(value)) await context.click(field)
    } else if (field.tagName.toLowerCase() === "select") {
      await context.point(field, labelOf(field))
      chooseOption(field, String(value ?? ""))
    } else {
      await context.type(field, String(value ?? ""))
    }
  }
  const button = submitButtonOf(form)
  if (button) await context.point(button, labelOf(button))
  if (button) form.requestSubmit(button)
  else form.requestSubmit()
  return settled()
}

/** The first enabled submit button of a form, if any. */
function submitButtonOf(form: HTMLFormElement): HTMLButtonElement | HTMLInputElement | undefined {
  return Array.from(form.elements).find((el) => {
    const button = el as HTMLButtonElement
    return (el.tagName.toLowerCase() === "button" || el.tagName.toLowerCase() === "input") && button.type === "submit" && !button.disabled
  }) as HTMLButtonElement | undefined
}

/** The radio buttons of a form with one name. */
function radiosOf(form: HTMLFormElement, name: string): HTMLInputElement[] {
  return Array.from(form.elements).filter((el) => el.getAttribute("name") === name && (el.getAttribute("type") || "").toLowerCase() === "radio") as HTMLInputElement[]
}

/** The app's own tool, as the registry runs it. */
function appRunnable(definition: ToolDefinition): Runnable {
  const { run, ...info } = definition
  return { info, target: () => null, what: () => "use " + info.name, run: (input, context) => run(input, context) }
}

/** A tool's info. */
function tool(name: string, description: string, properties: InputSchema["properties"], required: string[], effect: ToolEffect): ToolInfo {
  const inputSchema: InputSchema = { type: "object", properties }
  if (required.length) inputSchema.required = required
  return { name, description, inputSchema, effect }
}

/** The element the input's ref names; throws a helpful error if it is gone. */
function byRef(input: Record<string, unknown>): Element {
  const ref = String(input.ref ?? "")
  const el = elementOf(ref)
  if (!el || isIgnored(el)) throw new Error("No element with ref " + JSON.stringify(ref) + " on the page now. Call page_read for fresh refs.")
  return el
}

/** An element or the first match of a selector; throws if none. */
function resolve(target: Element | string): Element {
  const el = typeof target === "string" ? document.querySelector(target) : target
  if (!el) throw new Error("Nothing on the page matches " + JSON.stringify(target) + ".")
  return el
}

/** The element's label in quotes, for what the badge says. */
function quoted(el: Element): string {
  return JSON.stringify(labelOf(el) || refOf(el))
}

/** Presses an element the way a person's click would. */
function pressElement(el: Element): void {
  const html = el as HTMLElement
  if (typeof html.focus === "function") html.focus()
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
    const Event = type.startsWith("pointer") && typeof PointerEvent !== "undefined" ? PointerEvent : MouseEvent
    el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true, composed: true, button: 0 }))
  }
  html.click()
}

/** Clicks a link a moment after the call answers, so the answer gets out before the page may leave. */
async function openLater(el: Element): Promise<unknown> {
  const href = (el as HTMLAnchorElement).href
  setTimeout(() => pressElement(el), 100)
  return { opening: href }
}

/** Clears a text box and types into it letter by letter, so the app sees every key. */
async function typeInto(el: Element, text: string, signal: AbortSignal): Promise<void> {
  if (kindOf(el) !== "text") throw new Error("That element is not a text box.")
  const html = el as HTMLElement
  html.focus()
  setText(el, "", null)
  let typed = ""
  for (const letter of text) {
    if (signal.aborted) throw new Error("The call was cancelled.")
    el.dispatchEvent(new KeyboardEvent("keydown", { key: letter, bubbles: true }))
    typed += letter
    setText(el, typed, letter)
    el.dispatchEvent(new KeyboardEvent("keyup", { key: letter, bubbles: true }))
    await wait(TYPE_DELAY_MS)
  }
  el.dispatchEvent(new Event("change", { bubbles: true }))
}

/** Sets a text box's value through the native setter (so React sees it) and fires input. */
function setText(el: Element, value: string, letter: string | null): void {
  const tag = el.tagName.toLowerCase()
  if (tag === "input" || tag === "textarea") {
    const proto = tag === "input" ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set
    if (setter) setter.call(el, value)
    else (el as HTMLInputElement).value = value
  } else {
    el.textContent = value
  }
  const init = { bubbles: true, data: letter, inputType: letter === null ? "deleteContentBackward" : "insertText" }
  el.dispatchEvent(typeof InputEvent !== "undefined" ? new InputEvent("input", init) : new Event("input", { bubbles: true }))
}

/** Presses Enter in a text box, and sends its form unless the app handled the key. */
function pressEnter(el: Element): void {
  const init = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }
  const handled = !el.dispatchEvent(new KeyboardEvent("keydown", init))
  el.dispatchEvent(new KeyboardEvent("keypress", init))
  el.dispatchEvent(new KeyboardEvent("keyup", init))
  const form = (el as HTMLInputElement).form
  if (!handled && form && el.tagName.toLowerCase() !== "textarea") {
    const button = submitButtonOf(form)
    if (button) form.requestSubmit(button)
    else form.requestSubmit()
  }
}

/** Picks an option in a select by value, then by label (any case). */
function chooseOption(el: Element, wanted: string): void {
  if (el.tagName.toLowerCase() !== "select") throw new Error("That element is not a choice.")
  const select = el as HTMLSelectElement
  const options = Array.from(select.options)
  const lower = wanted.trim().toLowerCase()
  const option = options.find((o) => o.value === wanted) || options.find((o) => (o.label || o.text).trim().toLowerCase() === lower)
  if (!option) throw new Error("No option " + JSON.stringify(wanted) + ". The options are: " + options.map((o) => o.label || o.value).join(", ") + ".")
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set
  if (setter) setter.call(select, option.value)
  else select.value = option.value
  select.dispatchEvent(new Event("input", { bubbles: true }))
  select.dispatchEvent(new Event("change", { bubbles: true }))
}

/** Waits for the page to settle, then reads it again. */
async function settled(): Promise<unknown> {
  await wait(SETTLE_MS)
  await frame()
  await frame()
  return readPage()
}

/** Waits one animation frame (or a short time when the tab is hidden and frames stop). */
function frame(): Promise<void> {
  return new Promise((done) => {
    const fallback = setTimeout(done, 100)
    requestAnimationFrame(() => {
      clearTimeout(fallback)
      done()
    })
  })
}

/** Waits some milliseconds. */
function wait(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms))
}

/** Lower-case letters and digits, joined by _ (e.g. "Sign up!" -> "sign_up"). */
export function slug(text: string): string {
  let out = ""
  let gap = false
  for (const letter of text.toLowerCase()) {
    const keep = (letter >= "a" && letter <= "z") || (letter >= "0" && letter <= "9")
    if (!keep) gap = out.length > 0
    else {
      if (gap) out += "_"
      out += letter
      gap = false
    }
  }
  return out.slice(0, 40)
}
