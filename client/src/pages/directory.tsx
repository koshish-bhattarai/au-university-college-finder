import { useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Layout } from "@/components/layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useCompare } from "@/context/compare"
import { fetchMeta, fetchProviders } from "@/lib/api"
import { formatCount, locationLine, published } from "@/lib/format"

const ALL = "all"

function setParam(params: URLSearchParams, key: string, value: string) {
  if (value) params.set(key, value)
  else params.delete(key)
  if (key !== "page") params.delete("page")
  return params
}

export function DirectoryPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get("q") ?? ""
  const state = params.get("state") ?? ""
  const type = params.get("type") ?? ""
  const sort = params.get("sort") === "courses" ? "courses" : "name"
  const page = Math.max(1, Number(params.get("page")) || 1)
  const [draft, setDraft] = useState(q)
  const compare = useCompare()

  useEffect(() => {
    setDraft(q)
  }, [q])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (draft === q) return
      const next = setParam(new URLSearchParams(params), "q", draft.trim())
      setParams(next, { replace: true })
    }, 300)
    return () => window.clearTimeout(handle)
  }, [draft, params, q, setParams])

  const meta = useQuery({ queryKey: ["meta"], queryFn: fetchMeta })
  const providers = useQuery({
    queryKey: ["providers", q, state, type, sort, page],
    queryFn: () =>
      fetchProviders({
        q: q || undefined,
        state: state || undefined,
        type: type || undefined,
        sort,
        page,
      }),
  })

  const total = providers.data?.total ?? 0
  const pageSize = providers.data?.pageSize ?? 20
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  function update(key: string, value: string) {
    setParams(setParam(new URLSearchParams(params), key, value))
  }

  return (
    <Layout>
      <div className="max-w-3xl">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-primary">Find a provider</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Search the official CRICOS list of Australian education providers that can enrol overseas students. Figures
          come from that register, and blank fields stay blank.
        </p>
      </div>

      <form className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => event.preventDefault()}>
        <label className="sm:col-span-2 lg:col-span-1">
          <span className="mb-1.5 block text-sm font-semibold">Name or CRICOS code</span>
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search providers"
            aria-label="Name or CRICOS code"
          />
        </label>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">State</span>
          <Select value={state || ALL} onValueChange={(value) => update("state", value === ALL ? "" : value)}>
            <SelectTrigger aria-label="State">
              <SelectValue placeholder="All states" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All states</SelectItem>
              {(meta.data?.states ?? []).map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">Institution type</span>
          <Select value={type || ALL} onValueChange={(value) => update("type", value === ALL ? "" : value)}>
            <SelectTrigger aria-label="Institution type">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All types</SelectItem>
              {(meta.data?.institutionTypes ?? []).map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">Sort</span>
          <Select value={sort} onValueChange={(value) => update("sort", value === "name" ? "" : value)}>
            <SelectTrigger aria-label="Sort">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="courses">Active courses</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        {providers.isLoading
          ? "Loading providers…"
          : total === 0
            ? "Showing 0 providers"
            : `Showing ${from}–${to} of ${formatCount(total)}`}
      </p>

      <div className={compare.codes.length > 0 ? "mt-4 space-y-3 pb-24" : "mt-4 space-y-3"}>
        {providers.isLoading &&
          Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28 w-full" />)}
        {providers.isError && (
          <p className="rounded-lg border border-border bg-card p-5 text-sm">
            The directory could not be loaded. Check that the API is running and the database has been filled.
          </p>
        )}
        {providers.data?.items.length === 0 && (
          <p className="rounded-lg border border-border bg-card p-5 text-sm">No providers match these filters.</p>
        )}
        {providers.data?.items.map((provider) => {
          const selected = compare.has(provider.providerCode)
          return (
            <Card key={provider.providerCode} className={selected ? "border-primary" : undefined}>
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/providers/${provider.providerCode}`}
                      className="font-serif text-xl font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {provider.providerName}
                    </Link>
                    <Badge>{published(provider.institutionType)}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{locationLine(provider)}</p>
                  <p className="mt-1 text-sm">
                    <span className="font-semibold tabular-nums">{formatCount(provider.activeCourseCount)}</span>{" "}
                    {provider.activeCourseCount === 1 ? "active course" : "active courses"}
                    <span className="text-muted-foreground"> · CRICOS {provider.providerCode}</span>
                  </p>
                </div>
                <Button
                  type="button"
                  variant={selected ? "secondary" : "outline"}
                  disabled={!selected && compare.full}
                  onClick={() => compare.toggle(provider.providerCode)}
                >
                  {selected ? "Remove from compare" : compare.full ? "Compare is full" : "Add to compare"}
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {total > pageSize && (
        <div className="mt-6 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={page <= 1}
            onClick={() => update("page", page - 1 <= 1 ? "" : String(page - 1))}
          >
            Previous
          </Button>
          <p className="text-sm text-muted-foreground">
            Page {page} of {pageCount}
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={page >= pageCount}
            onClick={() => update("page", String(page + 1))}
          >
            Next
          </Button>
        </div>
      )}

      {compare.codes.length > 0 && (
        <div className="sticky bottom-4 mt-8 flex items-center justify-between gap-3 rounded-lg border border-primary bg-primary px-4 py-3 text-primary-foreground shadow-lg">
          <p className="text-sm font-semibold">{compare.codes.length} selected for compare</p>
          <Button asChild variant="secondary">
            <Link to={`/compare?codes=${compare.codes.join(",")}`}>Compare</Link>
          </Button>
        </div>
      )}
    </Layout>
  )
}
