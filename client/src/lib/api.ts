export type Provider = {
  providerCode: string
  providerName: string
  tradingName: string | null
  institutionType: string | null
  institutionCapacity: number | null
  website: string | null
  city: string | null
  state: string | null
  postcode: string | null
  courseCount: number
  activeCourseCount: number
  snapshotDate: string | null
  courseLevelCounts?: Record<string, number>
}

export type ProviderPage = {
  items: Provider[]
  total: number
  page: number
  pageSize: number
}

export type DirectoryMeta = {
  snapshotDate: string | null
  totalProviders: number
  states: string[]
  institutionTypes: string[]
}

export type ProviderQuery = {
  q?: string
  state?: string
  type?: string
  sort?: "name" | "courses"
  page?: number
  pageSize?: number
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`)
  }
  return response.json() as Promise<T>
}

export function fetchMeta() {
  return getJson<DirectoryMeta>("/api/meta")
}

export function fetchProviders(query: ProviderQuery) {
  const params = new URLSearchParams()
  if (query.q) params.set("q", query.q)
  if (query.state) params.set("state", query.state)
  if (query.type) params.set("type", query.type)
  if (query.sort) params.set("sort", query.sort)
  if (query.page) params.set("page", String(query.page))
  if (query.pageSize) params.set("pageSize", String(query.pageSize))
  const search = params.toString()
  return getJson<ProviderPage>(`/api/providers${search ? `?${search}` : ""}`)
}

export function fetchProvider(code: string) {
  return getJson<Provider>(`/api/providers/${encodeURIComponent(code)}`)
}
