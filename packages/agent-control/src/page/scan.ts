// Finds what an agent can use on the page: buttons, links, text boxes, checkboxes, choices and forms.
import type { PageElement, PageSnapshot, ToolEffect } from "../contract"
import { CONSEQUENTIAL_WORDS } from "./words"

const REF_ATTRIBUTE = "data-agent-ref"
const OVERLAY_ID = "agent-control-overlay"
const LABEL_LIMIT = 80
const TEXT_LIMIT = 4000
const TEXT_INPUT_TYPES = ["", "text", "search", "email", "url", "tel", "password", "number"]
const BUTTON_INPUT_TYPES = ["submit", "button", "reset", "image"]
const CANDIDATES = "button, [role=button], a[href], input, textarea, select, form, [contenteditable]"

let nextRef = 1

/** Every usable, visible element, each given a stable data-agent-ref. */
export function scanElements(root: ParentNode): PageElement[] {
  const found: PageElement[] = []
  for (const el of Array.from(root.querySelectorAll(CANDIDATES))) {
    const kind = kindOf(el)
    if (!kind || isIgnored(el) || !isVisible(el) || isDisabled(el)) continue
    found.push(describe(el, kind))
  }
  return found
}

/** The element a ref names, or null. */
export function elementOf(ref: string): Element | null {
  for (const el of Array.from(document.querySelectorAll("[" + REF_ATTRIBUTE + "]"))) {
    if (el.getAttribute(REF_ATTRIBUTE) === ref) return el
  }
  return null
}

/** The last ref given to each kind-and-label, so redrawn elements keep their refs. */
const refsByKey = new Map<string, string>()
/** What makes two elements "the same" across a redraw: tag, type and label. */
function refKey(el: Element): string { return el.tagName + "|" + (el.getAttribute("type") || "") + "|" + labelOf(el) }

/** The ref of an element, given one if it has none yet. */
export function refOf(el: Element): string {
  let ref = el.getAttribute(REF_ATTRIBUTE)
  if (!ref) {
    const key = refKey(el), old = refsByKey.get(key)
    // an app that draws a list again makes new elements: one with the same kind and label, whose old element is gone, keeps its ref
    ref = old && !elementOf(old) ? old : "e" + nextRef++
    el.setAttribute(REF_ATTRIBUTE, ref)
    refsByKey.set(key, ref)
  }
  return ref
}

/** What kind of usable thing an element is, or null if it is none. */
export function kindOf(el: Element): PageElement["kind"] | null {
  const tag = el.tagName.toLowerCase()
  if (tag === "form") return "form"
  if (tag === "select") return "choice"
  if (tag === "textarea") return "text"
  if (tag === "a") return el.hasAttribute("href") ? "link" : null
  if (tag === "button" || el.getAttribute("role") === "button") return "button"
  if (tag === "input") {
    const type = (el.getAttribute("type") || "").toLowerCase()
    if (type === "checkbox" || type === "radio") return "checkbox"
    if (BUTTON_INPUT_TYPES.includes(type)) return "button"
    if (TEXT_INPUT_TYPES.includes(type)) return "text"
    return null
  }
  if ((el as HTMLElement).isContentEditable) {
    const parent = el.parentElement
    return parent && parent.isContentEditable ? null : "text"
  }
  return null
}

/** The label a person would read for a control. */
export function labelOf(el: Element): string {
  const tag = el.tagName.toLowerCase()
  const html = el as HTMLElement
  const tries: (() => string | null | undefined)[] = [
    () => el.getAttribute("aria-label"),
    () => labelledBy(el),
    () => (el.id ? forLabel(el.id) : null),
    () => wrappingLabel(el),
    () => (tag === "form" ? el.getAttribute("data-agent-tool") : null),
    () => (tag === "form" ? formHeading(el) : null),
    () => el.getAttribute("placeholder"),
    () => el.getAttribute("title"),
    () => (tag === "select" || tag === "form" ? null : html.innerText),
    () => el.getAttribute("name"),
    () => (tag === "form" ? el.id : null),
    () => (tag === "input" ? (el as HTMLInputElement).value : null),
    () => (tag === "input" ? el.getAttribute("alt") : null),
  ]
  for (const attempt of tries) {
    const text = collapse(attempt() || "")
    if (text) return cut(text, LABEL_LIMIT)
  }
  return ""
}

/** How much using this control changes (data-agent-effect wins, then the words file). */
export function effectOf(el: Element): ToolEffect {
  const chosen = el.getAttribute("data-agent-effect")
  if (chosen === "none" || chosen === "modifies" || chosen === "consequential") return chosen
  const kind = kindOf(el)
  if (kind === "link") return "none"
  if (kind !== "button" && kind !== "form") return "modifies"
  const labels = [labelOf(el)]
  if (kind === "form") for (const button of submitButtons(el)) labels.push(labelOf(button))
  return labels.some(hasConsequentialWord) ? "consequential" : "modifies"
}

/** The page now: url, title, main text (cut to a few thousand letters) and its elements. */
export function readPage(): PageSnapshot {
  return {
    url: location.href,
    title: document.title,
    text: cut(collapse(document.body ? document.body.innerText : ""), TEXT_LIMIT),
    elements: scanElements(document),
  }
}

/** The submit buttons of a form. */
export function submitButtons(form: Element): Element[] {
  return Array.from(form.querySelectorAll("button, input")).filter((b) => {
    const type = (b.getAttribute("type") || (b.tagName.toLowerCase() === "button" ? "submit" : "")).toLowerCase()
    return type === "submit" || type === "image"
  })
}

/** Whether an element sits inside something the agent must not use. */
export function isIgnored(el: Element): boolean {
  return el.closest("[data-agent-ignore]") !== null || el.closest("#" + OVERLAY_ID) !== null
}

/** Joins runs of whitespace into single spaces and trims. */
export function collapse(text: string): string {
  let out = ""
  let space = false
  for (const letter of text) {
    if (letter.trim() === "") space = out.length > 0
    else {
      if (space) out += " "
      out += letter
      space = false
    }
  }
  return out
}

/** The lower-case words of a text, split on anything that is not a letter or digit. */
export function wordsOf(text: string): string[] {
  const words: string[] = []
  let word = ""
  for (const letter of text.toLowerCase()) {
    const isLetter = letter.toUpperCase() !== letter.toLowerCase() || (letter >= "0" && letter <= "9")
    if (isLetter) word += letter
    else if (word) {
      words.push(word)
      word = ""
    }
  }
  if (word) words.push(word)
  return words
}

/** Whether a label holds one of the consequential words (or phrases) as whole words. */
function hasConsequentialWord(label: string): boolean {
  const spaced = " " + wordsOf(label).join(" ") + " "
  return CONSEQUENTIAL_WORDS.some((entry) => spaced.includes(" " + wordsOf(entry).join(" ") + " "))
}

/** The element's entry for the snapshot. */
function describe(el: Element, kind: PageElement["kind"]): PageElement {
  const entry: PageElement = { ref: refOf(el), kind, label: labelOf(el), effect: effectOf(el) }
  if (kind === "link") entry.href = (el as HTMLAnchorElement).href
  if (kind === "checkbox") entry.checked = (el as HTMLInputElement).checked
  if (kind === "text") entry.value = cut(textValue(el), LABEL_LIMIT * 4)
  if (kind === "choice") {
    const select = el as HTMLSelectElement
    entry.value = select.value
    entry.options = Array.from(select.options).map((o) => collapse(o.label || o.text) || o.value)
  }
  return entry
}

/** What a text box holds now. */
function textValue(el: Element): string {
  const tag = el.tagName.toLowerCase()
  if (tag === "input" || tag === "textarea") return (el as HTMLInputElement).value
  return (el as HTMLElement).innerText || ""
}

/** Whether a person could see the element. */
function isVisible(el: Element): boolean {
  if (el.getClientRects().length === 0) return false
  const style = getComputedStyle(el)
  return style.visibility !== "hidden" && style.display !== "none"
}

/** Whether the element is turned off. */
function isDisabled(el: Element): boolean {
  if (el.matches(":disabled")) return true
  return el.getAttribute("aria-disabled") === "true"
}

/** The text of the elements named by aria-labelledby. */
function labelledBy(el: Element): string {
  const ids = (el.getAttribute("aria-labelledby") || "").split(" ").filter(Boolean)
  return ids.map((id) => {
    const named = document.getElementById(id)
    return named ? (named as HTMLElement).innerText || named.textContent || "" : ""
  }).join(" ")
}

/** The text of a <label for=id>. */
function forLabel(id: string): string {
  for (const label of Array.from(document.querySelectorAll("label"))) {
    if (label.htmlFor === id) return label.innerText || label.textContent || ""
  }
  return ""
}

/** The text of a label that wraps the control, without the control's own text. */
function wrappingLabel(el: Element): string {
  const label = el.closest("label")
  if (!label || label === el) return ""
  return label.innerText || label.textContent || ""
}

/** The first legend or heading inside a form. */
function formHeading(form: Element): string {
  const heading = form.querySelector("legend, h1, h2, h3, h4, h5, h6")
  return heading ? (heading as HTMLElement).innerText || heading.textContent || "" : ""
}

/** Cuts text to a length, with an ellipsis when cut. */
function cut(text: string, limit: number): string {
  return text.length <= limit ? text : text.slice(0, limit - 1) + "…"
}
