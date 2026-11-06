import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { Readable } from "node:stream"
import { parse } from "csv-parse"

export function toDateOnly(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString().slice(0, 10)
}

export async function openCsv(source) {
  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source, {
      headers: {
        Accept: "text/csv,*/*",
        "User-Agent": "au-provider-directory/0.1 (CRICOS snapshot loader)",
      },
    })
    if (!response.ok || !response.body) {
      throw new Error(`Could not download ${source}: ${response.status}`)
    }
    return {
      stream: Readable.fromWeb(response.body),
      snapshotDate: toDateOnly(response.headers.get("last-modified")),
    }
  }

  const info = await stat(source)
  return {
    stream: createReadStream(source),
    snapshotDate: toDateOnly(info.mtime),
  }
}

export function rowsFrom(stream) {
  return stream.pipe(
    parse({
      columns: true,
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
    }),
  )
}
