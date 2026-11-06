import dotenv from "dotenv"
import { fileURLToPath } from "node:url"
import { createPool } from "../../db/pool.js"
import { openCsv, rowsFrom } from "./csv.js"
import { isExpired, normalizeState, parseCapacity, pick } from "./normalize.js"

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) })

const INSTITUTIONS_URL =
  "https://data.gov.au/data/dataset/e5ae7059-bfa8-4fa4-a5c0-c13cf3520193/resource/7f6941f3-5327-4db7-b556-5f16d77f63c1/download/cricos-institutions.csv"
const COURSES_URL =
  "https://data.gov.au/data/dataset/e5ae7059-bfa8-4fa4-a5c0-c13cf3520193/resource/48cacf69-2082-415e-9595-f17d0c3a4af0/download/cricos-courses.csv"

function argument(name) {
  const index = process.argv.indexOf(name)
  if (index === -1) return null
  const value = process.argv[index + 1]
  if (!value || value.startsWith("--")) {
    throw new Error(`${name} needs a value`)
  }
  return value
}

function emptyLevels() {
  return new Map()
}

async function readInstitutions(source) {
  const opened = await openCsv(source)
  const providers = new Map()
  let skipped = 0

  for await (const row of rowsFrom(opened.stream)) {
    const providerCode = pick(row, "CRICOS Provider Code", "Provider Code")
    if (!providerCode) {
      skipped += 1
      continue
    }

    const institutionName = pick(row, "Institution Name", "Provider Name")
    const tradingName = pick(row, "Trading Name")
    const providerName = institutionName ?? tradingName
    if (!providerName) {
      skipped += 1
      continue
    }

    if (providers.has(providerCode)) skipped += 1

    providers.set(providerCode, {
      providerCode,
      providerName,
      tradingName,
      institutionType: pick(row, "Institution Type"),
      institutionCapacity: parseCapacity(pick(row, "Institution Capacity")),
      website: pick(row, "Website"),
      city: pick(row, "Postal Address City", "City"),
      state: normalizeState(pick(row, "Postal Address State", "State")),
      postcode: pick(row, "Postal Address Postcode", "Postcode"),
    })
  }

  return { providers, skipped, snapshotDate: opened.snapshotDate }
}

async function readCourseCounts(source) {
  const opened = await openCsv(source)
  const counts = new Map()

  for await (const row of rowsFrom(opened.stream)) {
    const providerCode = pick(row, "CRICOS Provider Code", "Provider Code")
    if (!providerCode) continue

    let entry = counts.get(providerCode)
    if (!entry) {
      entry = { courseCount: 0, activeCourseCount: 0, levels: emptyLevels() }
      counts.set(providerCode, entry)
    }

    entry.courseCount += 1
    if (!isExpired(pick(row, "Expired"))) entry.activeCourseCount += 1

    const level = pick(row, "Course Level") ?? "Not specified"
    entry.levels.set(level, (entry.levels.get(level) ?? 0) + 1)
  }

  return counts
}

function levelJson(levels) {
  return Object.fromEntries([...levels.entries()].sort((left, right) => left[0].localeCompare(right[0])))
}

async function upsertProviders(client, rows) {
  const existing = await client.query(
    "SELECT provider_code FROM providers WHERE provider_code = ANY($1::text[])",
    [rows.map((row) => row.providerCode)],
  )
  const existingCodes = new Set(existing.rows.map((row) => row.provider_code))

  for (let offset = 0; offset < rows.length; offset += 200) {
    const batch = rows.slice(offset, offset + 200).map((row) => ({
      provider_code: row.providerCode,
      provider_name: row.providerName,
      trading_name: row.tradingName,
      institution_type: row.institutionType,
      institution_capacity: row.institutionCapacity,
      website: row.website,
      city: row.city,
      state: row.state,
      postcode: row.postcode,
      course_count: row.courseCount,
      active_course_count: row.activeCourseCount,
      course_level_counts: row.courseLevelCounts,
      snapshot_date: row.snapshotDate,
    }))

    await client.query(
      `
        INSERT INTO providers (
          provider_code,
          provider_name,
          trading_name,
          institution_type,
          institution_capacity,
          website,
          city,
          state,
          postcode,
          course_count,
          active_course_count,
          course_level_counts,
          snapshot_date
        )
        SELECT
          provider_code,
          provider_name,
          trading_name,
          institution_type,
          institution_capacity,
          website,
          city,
          state,
          postcode,
          course_count,
          active_course_count,
          course_level_counts,
          snapshot_date
        FROM jsonb_to_recordset($1::jsonb) AS incoming (
          provider_code text,
          provider_name text,
          trading_name text,
          institution_type text,
          institution_capacity int,
          website text,
          city text,
          state text,
          postcode text,
          course_count int,
          active_course_count int,
          course_level_counts jsonb,
          snapshot_date date
        )
        ON CONFLICT (provider_code) DO UPDATE SET
          provider_name = EXCLUDED.provider_name,
          trading_name = EXCLUDED.trading_name,
          institution_type = EXCLUDED.institution_type,
          institution_capacity = EXCLUDED.institution_capacity,
          website = EXCLUDED.website,
          city = EXCLUDED.city,
          state = EXCLUDED.state,
          postcode = EXCLUDED.postcode,
          course_count = EXCLUDED.course_count,
          active_course_count = EXCLUDED.active_course_count,
          course_level_counts = EXCLUDED.course_level_counts,
          snapshot_date = EXCLUDED.snapshot_date
      `,
      [JSON.stringify(batch)],
    )
  }

  return {
    inserted: rows.length - existingCodes.size,
    updated: existingCodes.size,
  }
}

async function main() {
  const institutionsSource = argument("--institutions") ?? INSTITUTIONS_URL
  const coursesSource = argument("--courses") ?? COURSES_URL
  const snapshotOverride = argument("--snapshot-date")

  if (snapshotOverride && !/^\d{4}-\d{2}-\d{2}$/.test(snapshotOverride)) {
    throw new Error("--snapshot-date must be YYYY-MM-DD")
  }

  const [{ providers, skipped, snapshotDate: fileSnapshot }, courseCounts] = await Promise.all([
    readInstitutions(institutionsSource),
    readCourseCounts(coursesSource),
  ])

  const snapshotDate = snapshotOverride ?? fileSnapshot
  if (!snapshotDate) {
    throw new Error("Could not read a snapshot date. Pass --snapshot-date YYYY-MM-DD.")
  }
  if (providers.size === 0) {
    throw new Error("No providers were read. The database was not changed.")
  }

  const rows = [...providers.values()].map((provider) => {
    const counts = courseCounts.get(provider.providerCode)
    return {
      ...provider,
      courseCount: counts?.courseCount ?? 0,
      activeCourseCount: counts?.activeCourseCount ?? 0,
      courseLevelCounts: levelJson(counts?.levels ?? emptyLevels()),
      snapshotDate,
    }
  })

  const pool = createPool()
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const { inserted, updated } = await upsertProviders(client, rows)
    const removed = await client.query("DELETE FROM providers WHERE NOT (provider_code = ANY($1::text[]))", [
      rows.map((row) => row.providerCode),
    ])
    await client.query("COMMIT")

    console.log(`Snapshot date: ${snapshotDate}`)
    console.log(`Inserted: ${inserted}`)
    console.log(`Updated: ${updated}`)
    console.log(`Removed: ${removed.rowCount}`)
    console.log(`Skipped: ${skipped}`)
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
