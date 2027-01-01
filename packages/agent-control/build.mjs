// Builds dist/: page.js is the script the browser loads (one file, no imports); the rest run in Node.
import { build } from "esbuild"
import { chmodSync } from "node:fs"
const node = { platform: "node", format: "esm", bundle: true, target: "node20", external: ["vite"] }
await build({ entryPoints: ["src/page/index.ts"], outfile: "dist/page.js", bundle: true, format: "iife", target: "es2020", platform: "browser" })
await build({ ...node, entryPoints: ["src/server/index.ts"], outfile: "dist/server.js" })
await build({ ...node, entryPoints: ["src/server/vite.ts"], outfile: "dist/vite.js" })
await build({ ...node, entryPoints: ["src/server/cli.ts"], outfile: "dist/cli.js", banner: { js: "#!/usr/bin/env node" } })
chmodSync("dist/cli.js", 0o755)
console.log("built dist/page.js, server.js, vite.js, cli.js")
