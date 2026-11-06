import cors from "cors"
import dotenv from "dotenv"
import express from "express"
import { fileURLToPath } from "node:url"
import { createPool } from "../../db/pool.js"
import { createProviderRouter } from "./providers.js"

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) })

const pool = createPool()
const app = express()
const port = Number(process.env.PORT) || 3001
const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173"

app.use(cors({ origin }))
app.use("/api", createProviderRouter(pool))

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ error: "Could not load providers" })
})

const server = app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
})

async function shutdown() {
  server.close()
  await pool.end()
}

process.on("SIGINT", () => {
  shutdown().finally(() => process.exit(0))
})
process.on("SIGTERM", () => {
  shutdown().finally(() => process.exit(0))
})
