# agent-control

Lets a coding agent such as Claude Code use your web app **while your dev server runs**, and lets you watch it:
a badge says the agent is connected, and a ghost cursor moves to each box and button before the agent uses it.

- The page's buttons, links, text boxes, checkboxes, choices and forms become tools. Each form becomes its own tool (`form_<name>`).
- Your app can add its own named tools with `window.agentControl.defineTool(...)`.
- Anything that deletes, sends, pays or publishes asks the person on the page first (Allow / Deny).
- Where the browser has WebMCP, the same tools are offered to the browser's own agent. Both shapes are handled: the spec's current `window.toolManager.registerTool` and the older `document.modelContext` / `navigator.modelContext.registerTool`. Where it has none, everything else still works.
- Dev only. The Vite plugin runs only in `vite dev`; a production build holds none of this package. Everything listens on 127.0.0.1 and every call needs the run's token.

Not published to npm yet.

## Add it

**Vite**

```js
// vite.config.js
import agentControl from "agent-control/vite"
export default { plugins: [agentControl({ name: "todo" })] }
```

`vite dev` prints the line to connect Claude Code:

```
claude mcp add --transport http todo http://localhost:5173/__agent/mcp?t=<token>
```

The token is kept in `node_modules/.cache/agent-control/token`, so the line stays the same across restarts.

**Any other local server**

Run a hub on its own and paste the script tag it prints into your page (dev copy only):

```
npx agent-control hub --port 8977
```

Or serve a folder with the hub built in: `npx agent-control serve ./public`.
Or, in your own Node server: `const hub = createHub()` from `agent-control/server`, call `hub.handle(req, res)` first in each request, and send HTML through `hub.inject(html)`.

An agent that only speaks stdio MCP can use `npx agent-control mcp --url <the mcp url>`.

## Your own tools

```js
window.agentControl.defineTool({
  name: "add_lesson_line",
  description: "Type one line into the chat and send it.",
  effect: "modifies",            // "none" | "modifies" | "consequential" (asks the person first)
  inputSchema: { type: "object", properties: { line: { type: "string" } }, required: ["line"] },
  async run(input, page) {       // page: point, click, type, ask, readPage, signal — all shown with the cursor
    await page.type("#input", input.line)
    await page.click("#send")
    return page.readPage()
  },
})
```

If your script runs before the runtime, wait for the `agent-control:ready` window event.
Pass `scan: false` to `createHub` (or the plugin) to offer only your own tools.
Mark controls with `data-agent-effect="none|modifies|consequential"`, a form's tool name with `data-agent-tool`, and hide parts with `data-agent-ignore`.

## Checks

```
npm install
npm run check     # types, then 22 tests: page, overlay, hub, and the example app end to end (needs Playwright's Chromium)
```

`test/example.test.mjs` is the acceptance check: through MCP alone an agent adds a to-do, ticks one done and deletes one after the person presses Allow, and the example's `vite build` contains none of the package.

## Layout

- `src/contract.ts` — every shared type and the HTTP protocol.
- `src/page/` — the browser runtime: `scan` (what's on the page), `tools` (built-in, form and app tools), `overlay` (badge, cursor, Allow/Deny), `webmcp` (the browser's own WebMCP), `client` (talks to the hub).
- `src/server/` — `hub` (serves the runtime, speaks MCP), `vite` (the plugin), `cli`, `stdio`.
- `example/` — a small to-do app that knows nothing about agents.
- `ledger.json` — the build's contract split and decisions; `node progress.mjs` reads progress from the code.
