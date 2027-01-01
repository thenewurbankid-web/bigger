// The example uses the package straight from ../dist, as an app would use "agent-control/vite".
import { defineConfig } from "vite"
import agentControl from "../dist/vite.js"
export default defineConfig({ plugins: [agentControl({ name: "todo" })] })
