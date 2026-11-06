export function cleanText(value) {
  if (value == null) return null
  const trimmed = String(value).trim().replace(/\s+/g, " ")
  return trimmed === "" ? null : trimmed
}

const STATE_NAMES = new Map([
  ["act", "ACT"],
  ["australian capital territory", "ACT"],
  ["nsw", "NSW"],
  ["new south wales", "NSW"],
  ["nt", "NT"],
  ["northern territory", "NT"],
  ["qld", "QLD"],
  ["queensland", "QLD"],
  ["sa", "SA"],
  ["south australia", "SA"],
  ["tas", "TAS"],
  ["tasmania", "TAS"],
  ["vic", "VIC"],
  ["victoria", "VIC"],
  ["wa", "WA"],
  ["western australia", "WA"],
])

export function normalizeState(value) {
  const text = cleanText(value)
  if (!text) return null
  const known = STATE_NAMES.get(text.toLowerCase())
  if (known) return known
  return text.toUpperCase()
}

export function parseCapacity(value) {
  const text = cleanText(value)
  if (!text) return null
  const numeric = text.replace(/,/g, "")
  if (!/^\d+$/.test(numeric)) return null
  const parsed = Number(numeric)
  if (!Number.isSafeInteger(parsed)) return null
  return parsed
}

export function isExpired(value) {
  const text = cleanText(value)
  if (!text) return false
  const flag = text.toLowerCase()
  return flag === "yes" || flag === "y" || flag === "true" || flag === "1"
}

export function pick(row, ...names) {
  const entries = new Map()
  for (const [key, value] of Object.entries(row)) {
    entries.set(key.trim().toLowerCase(), value)
  }
  for (const name of names) {
    if (!entries.has(name.toLowerCase())) continue
    const text = cleanText(entries.get(name.toLowerCase()))
    if (text) return text
  }
  return null
}
