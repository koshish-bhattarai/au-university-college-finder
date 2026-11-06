import dotenv from "dotenv"
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { createPool } from "../../db/pool.js"

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) })

const sql = await readFile(new URL("../../db/schema.sql", import.meta.url), "utf8")
const pool = createPool()

try {
  await pool.query(sql)
  console.log("Schema applied")
} finally {
  await pool.end()
}
