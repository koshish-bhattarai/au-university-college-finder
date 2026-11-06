import type { Provider } from "@/lib/api"

export function published(value: string | number | null | undefined) {
  if (value == null) return "Not published"
  const text = String(value).trim()
  return text === "" ? "Not published" : text
}

export function formatCount(value: number | null | undefined) {
  if (value == null) return "Not published"
  return new Intl.NumberFormat("en-AU").format(value)
}

export function formatSnapshot(value: string | null | undefined) {
  if (!value) return null
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return value
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

export function locationLine(provider: Pick<Provider, "city" | "state" | "postcode">) {
  const parts = [provider.city, provider.state, provider.postcode].filter(Boolean)
  return parts.length > 0 ? parts.join(", ") : "Not published"
}

export function websiteHref(website: string) {
  const trimmed = website.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^[a-z0-9.-]+\.[a-z]{2,}(?:[/:?#].*)?$/i.test(trimmed)) return `https://${trimmed}`
  return null
}

export function levelEntries(counts: Record<string, number> | undefined) {
  if (!counts) return []
  return Object.entries(counts).sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
}
