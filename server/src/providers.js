import { Router } from "express"
import { z } from "zod"

const listQuery = z.object({
  q: z.string().trim().max(80).optional(),
  state: z.string().trim().max(20).optional(),
  type: z.string().trim().max(80).optional(),
  sort: z.enum(["name", "courses"]).default("name"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
})

const codeParam = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9]{1,20}$/),
})

const providerColumns = `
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
`

function blankToNull(value) {
  if (value == null) return undefined
  const trimmed = String(value).trim()
  return trimmed === "" ? undefined : trimmed
}

function dateOnly(value) {
  if (!value) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

export function toProvider(row, { includeLevels = false } = {}) {
  const provider = {
    providerCode: row.provider_code,
    providerName: row.provider_name,
    tradingName: row.trading_name,
    institutionType: row.institution_type,
    institutionCapacity: row.institution_capacity,
    website: row.website,
    city: row.city,
    state: row.state,
    postcode: row.postcode,
    courseCount: row.course_count,
    activeCourseCount: row.active_course_count,
    snapshotDate: dateOnly(row.snapshot_date),
  }

  if (includeLevels) {
    provider.courseLevelCounts = row.course_level_counts ?? {}
  }

  return provider
}

function likePattern(value) {
  return `%${value.replace(/[\\%_]/g, (character) => `\\${character}`)}%`
}

export function createProviderRouter(pool) {
  const router = Router()

  router.get("/meta", async (_req, res, next) => {
    try {
      const [summary, states, types] = await Promise.all([
        pool.query(`
          SELECT max(snapshot_date) AS snapshot_date, count(*)::int AS total
          FROM providers
        `),
        pool.query(`
          SELECT DISTINCT state
          FROM providers
          WHERE state IS NOT NULL AND state <> ''
          ORDER BY state
        `),
        pool.query(`
          SELECT DISTINCT institution_type
          FROM providers
          WHERE institution_type IS NOT NULL AND institution_type <> ''
          ORDER BY institution_type
        `),
      ])

      res.json({
        snapshotDate: dateOnly(summary.rows[0].snapshot_date),
        totalProviders: summary.rows[0].total,
        states: states.rows.map((row) => row.state),
        institutionTypes: types.rows.map((row) => row.institution_type),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get("/providers", async (req, res, next) => {
    try {
      const flat = Object.fromEntries(
        Object.entries(req.query).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
      )
      const parsed = listQuery.safeParse({
        q: blankToNull(flat.q),
        state: blankToNull(flat.state),
        type: blankToNull(flat.type),
        sort: blankToNull(flat.sort),
        page: blankToNull(flat.page),
        pageSize: blankToNull(flat.pageSize),
      })

      if (!parsed.success) {
        res.status(400).json({ error: "Invalid query" })
        return
      }

      const { q, state, type, sort, page, pageSize } = parsed.data
      const filters = `
        ($1::text IS NULL OR provider_name ILIKE $1 ESCAPE '\\' OR trading_name ILIKE $1 ESCAPE '\\' OR provider_code ILIKE $1 ESCAPE '\\')
        AND ($2::text IS NULL OR state = $2)
        AND ($3::text IS NULL OR institution_type = $3)
      `
      const values = [q ? likePattern(q) : null, state ?? null, type ?? null]
      const orderBy =
        sort === "courses"
          ? "active_course_count DESC, lower(provider_name) ASC"
          : "lower(provider_name) ASC"

      const [items, total] = await Promise.all([
        pool.query(
          `
            SELECT ${providerColumns}
            FROM providers
            WHERE ${filters}
            ORDER BY ${orderBy}
            LIMIT $4 OFFSET $5
          `,
          [...values, pageSize, (page - 1) * pageSize],
        ),
        pool.query(`SELECT count(*)::int AS total FROM providers WHERE ${filters}`, values),
      ])

      res.json({
        items: items.rows.map((row) => toProvider(row)),
        total: total.rows[0].total,
        page,
        pageSize,
      })
    } catch (error) {
      next(error)
    }
  })

  router.get("/providers/:code", async (req, res, next) => {
    try {
      const parsed = codeParam.safeParse(req.params)
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid provider code" })
        return
      }

      const result = await pool.query(
        `SELECT ${providerColumns} FROM providers WHERE provider_code = $1`,
        [parsed.data.code],
      )

      if (result.rowCount === 0) {
        res.status(404).json({ error: "Provider not found" })
        return
      }

      res.json(toProvider(result.rows[0], { includeLevels: true }))
    } catch (error) {
      next(error)
    }
  })

  return router
}
