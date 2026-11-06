import pg from "pg"

const { Pool } = pg

// Return DATE columns as YYYY-MM-DD so the calendar day does not shift with timezone.
pg.types.setTypeParser(1082, (value) => value)

function hostnameOf(connectionString) {
  try {
    return new URL(connectionString).hostname
  } catch {
    return ""
  }
}

export function createPool() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and add your Supabase Postgres URL.")
  }

  const hostname = hostnameOf(connectionString)
  const supabaseHost = hostname.endsWith("supabase.co") || hostname.endsWith("supabase.com")
  const requiresSsl = supabaseHost || /[?&]sslmode=require(?:&|$)/.test(connectionString)

  return new Pool({
    connectionString,
    ssl: requiresSsl ? { rejectUnauthorized: false } : undefined,
    max: 10,
  })
}
