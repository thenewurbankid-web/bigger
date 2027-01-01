// Offers the tools to the browser's own agent where the browser has WebMCP, in whichever shape it has.
// Shapes: window.toolManager.registerTool({name, execute, naturalLanguageProperties:{description,inputSchema,outputSchema,annotations:{effectHint}}, signal})
//         document.modelContext / navigator.modelContext .registerTool({name, description, inputSchema, annotations:{readOnlyHint}, execute}, {signal})
import type { ToolInfo } from "../contract"
import type { Registry } from "./tools"

type Shape = "toolManager" | "document.modelContext" | "navigator.modelContext" | "none"
interface Registrar { registerTool(...args: unknown[]): unknown }

let nextId = -1

/** Which WebMCP the browser has, or "none". */
export function browserWebMcp(): Shape {
  try {
    if (hasRegister((window as unknown as { toolManager?: unknown }).toolManager)) return "toolManager"
    if (hasRegister((document as unknown as { modelContext?: unknown }).modelContext)) return "document.modelContext"
    if (hasRegister((navigator as unknown as { modelContext?: unknown }).modelContext)) return "navigator.modelContext"
  } catch {}
  return "none"
}

/** Registers every tool, and registers again when the list changes. Returns a stop function. */
export function offerToBrowser(registry: Registry): () => void {
  const shape = browserWebMcp()
  if (shape === "none") return () => {}
  let current = new AbortController()
  let unregisters: (() => void)[] = []
  let stopped = false

  /** Drops the old registrations and registers the tools as they are now. */
  function registerAll(): void {
    current.abort()
    for (const unregister of unregisters) safely(unregister)
    current = new AbortController()
    unregisters = []
    for (const info of safely(() => registry.list()) || []) safely(() => registerOne(shape, info, registry, current.signal, unregisters))
  }

  registerAll()
  registry.onChange(() => {
    if (!stopped) registerAll()
  })
  return () => {
    stopped = true
    current.abort()
    for (const unregister of unregisters) safely(unregister)
  }
}

/** Registers one tool in the browser's shape. */
function registerOne(shape: Shape, info: ToolInfo, registry: Registry, signal: AbortSignal, unregisters: (() => void)[]): void {
  const execute = (input: unknown, options?: { signal?: AbortSignal }) => runTool(registry, info.name, input, options && options.signal)
  if (shape === "toolManager") {
    const manager = (window as unknown as { toolManager: Registrar }).toolManager
    const naturalLanguageProperties = {
      title: info.name,
      description: info.description,
      inputSchema: info.inputSchema,
      outputSchema: { type: "object" },
      annotations: { effectHint: info.effect },
    }
    keep(manager.registerTool({ name: info.name, execute, naturalLanguageProperties, signal }), unregisters)
    return
  }
  const context = (shape === "document.modelContext" ? (document as unknown as { modelContext: Registrar }) : (navigator as unknown as { modelContext: Registrar })).modelContext
  const described = { name: info.name, description: info.description, inputSchema: info.inputSchema, annotations: { readOnlyHint: info.effect === "none" }, execute }
  keep(context.registerTool(described, { signal }), unregisters)
}

/** Runs a tool for the browser's agent: its output, or an Error with the reason. */
async function runTool(registry: Registry, name: string, input: unknown, signal?: AbortSignal): Promise<unknown> {
  const args = input && typeof input === "object" ? (input as Record<string, unknown>) : {}
  const result = await registry.call(nextId--, name, args, signal || new AbortController().signal)
  if (!result.ok) throw new Error(result.error || "The tool failed.")
  return result.output
}

/** Keeps an unregister function from what registerTool returned (a value or a promise), and swallows a rejection. */
function keep(returned: unknown, unregisters: (() => void)[]): void {
  const take = (value: unknown) => {
    const unregister = value && (value as { unregister?: unknown }).unregister
    if (typeof unregister === "function") unregisters.push(() => unregister.call(value))
  }
  if (returned && typeof (returned as Promise<unknown>).then === "function") (returned as Promise<unknown>).then(take, () => {})
  else take(returned)
}

/** Whether a thing has a registerTool function. */
function hasRegister(thing: unknown): boolean {
  return !!thing && typeof (thing as Registrar).registerTool === "function"
}

/** Runs a function and returns its value, or undefined if it throws. */
function safely<T>(run: () => T): T | undefined {
  try {
    return run()
  } catch {
    return undefined
  }
}
