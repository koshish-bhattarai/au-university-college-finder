import { useQueries } from "@tanstack/react-query"
import { useEffect, useMemo, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Layout } from "@/components/layout"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { parseCodes, useCompare } from "@/context/compare"
import { fetchProvider, type Provider } from "@/lib/api"
import { formatCount, levelEntries, published, websiteHref } from "@/lib/format"

function websiteCell(provider: Provider | undefined) {
  if (!provider?.website) return "Not published"
  const href = websiteHref(provider.website)
  if (!href) return provider.website
  return (
    <a className="underline underline-offset-4" href={href} target="_blank" rel="noreferrer">
      {provider.website}
    </a>
  )
}

function levelsCell(provider: Provider | undefined) {
  const entries = levelEntries(provider?.courseLevelCounts)
  if (entries.length === 0) return "Not published"
  return entries.map(([level, count]) => `${level} ${formatCount(count)}`).join(", ")
}

export function ComparePage() {
  const [params, setParams] = useSearchParams()
  const compare = useCompare()
  const codeKey = params.get("codes") ?? ""
  const codes = useMemo(() => parseCodes(codeKey), [codeKey])

  useEffect(() => {
    if (codes.length > 0) compare.setCodes(codes)
  }, [codes, compare.setCodes])

  const results = useQueries({
    queries: codes.map((code) => ({
      queryKey: ["provider", code],
      queryFn: () => fetchProvider(code),
    })),
  })

  function remove(code: string) {
    const next = codes.filter((item) => item !== code)
    compare.setCodes(next)
    if (next.length === 0) setParams({})
    else setParams({ codes: next.join(",") })
  }

  const rows: { label: string; cell: (provider: Provider | undefined, missing: boolean) => ReactNode }[] = [
    { label: "CRICOS code", cell: (provider, missing) => (missing ? "Not in this snapshot" : published(provider?.providerCode)) },
    { label: "Trading name", cell: (provider, missing) => (missing ? "Not published" : published(provider?.tradingName)) },
    { label: "Institution type", cell: (provider, missing) => (missing ? "Not published" : published(provider?.institutionType)) },
    { label: "City", cell: (provider, missing) => (missing ? "Not published" : published(provider?.city)) },
    { label: "State", cell: (provider, missing) => (missing ? "Not published" : published(provider?.state)) },
    { label: "Postcode", cell: (provider, missing) => (missing ? "Not published" : published(provider?.postcode)) },
    {
      label: "Institution capacity",
      cell: (provider, missing) => (missing ? "Not published" : formatCount(provider?.institutionCapacity)),
    },
    {
      label: "Active courses",
      cell: (provider, missing) => (missing ? "Not published" : formatCount(provider?.activeCourseCount)),
    },
    {
      label: "All courses",
      cell: (provider, missing) => (missing ? "Not published" : formatCount(provider?.courseCount)),
    },
    { label: "Website", cell: (provider, missing) => (missing ? "Not published" : websiteCell(provider)) },
    { label: "Courses by level", cell: (provider, missing) => (missing ? "Not published" : levelsCell(provider)) },
  ]

  return (
    <Layout>
      <h1 className="font-serif text-4xl font-semibold tracking-tight text-primary">Compare</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        Place two or three providers side by side. The address in this page can be shared.
      </p>

      {codes.length < 2 && (
        <p className="mt-6 rounded-lg border border-border bg-card p-5 text-sm">
          Choose at least two providers from the <Link className="font-semibold underline" to="/">directory</Link>.
          {codes.length === 1 ? " One provider is selected so far." : ""}
        </p>
      )}

      {codes.length > 0 && (
        <div className="mt-6 rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-40">Field</TableHead>
                {codes.map((code, index) => {
                  const provider = results[index]?.data
                  return (
                    <TableHead key={code} className="min-w-52">
                      <div className="space-y-2">
                        {provider ? (
                          <Link className="underline-offset-4 hover:underline" to={`/providers/${code}`}>
                            {provider.providerName}
                          </Link>
                        ) : (
                          <span>{code}</span>
                        )}
                        <div>
                          <Button type="button" variant="outline" size="sm" onClick={() => remove(code)}>
                            Remove
                          </Button>
                        </div>
                      </div>
                    </TableHead>
                  )
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.label}>
                  <TableCell className="font-semibold text-muted-foreground">{row.label}</TableCell>
                  {codes.map((code, index) => (
                    <TableCell key={code}>
                      {results[index]?.isLoading
                        ? "Loading…"
                        : row.cell(results[index]?.data, Boolean(results[index]?.isError))}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Layout>
  )
}