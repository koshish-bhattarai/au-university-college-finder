import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "react-router-dom"
import { Layout } from "@/components/layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useCompare } from "@/context/compare"
import { fetchProvider, type Provider } from "@/lib/api"
import { formatCount, formatSnapshot, levelEntries, locationLine, published, websiteHref } from "@/lib/format"

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div className="border-b border-border py-3">
      <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  )
}

export function DetailPage() {
  const { code = "" } = useParams()
  const compare = useCompare()
  const provider = useQuery({
    queryKey: ["provider", code],
    queryFn: () => fetchProvider(code),
    enabled: /^[A-Za-z0-9]{1,20}$/.test(code),
  })

  return (
    <Layout>
      <Link to="/" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
        Back to directory
      </Link>

      {provider.isLoading && (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}

      {(provider.isError || !/^[A-Za-z0-9]{1,20}$/.test(code)) && !provider.isLoading && (
        <p className="mt-6 rounded-lg border border-border bg-card p-5 text-sm">
          This provider is not in the loaded snapshot.
        </p>
      )}

      {provider.data && (
        <ProviderDetail
          provider={provider.data}
          selected={compare.has(provider.data.providerCode)}
          compareFull={compare.full}
          onToggle={() => compare.toggle(provider.data?.providerCode ?? code)}
        />
      )}
    </Layout>
  )
}

function ProviderDetail({
  provider,
  selected,
  compareFull,
  onToggle,
}: {
  provider: Provider
  selected: boolean
  compareFull: boolean
  onToggle: () => void
}) {
  const levels = levelEntries(provider.courseLevelCounts)
  const href = provider.website ? websiteHref(provider.website) : null

  return (
    <article className="mt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-primary">{provider.providerName}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge variant="outline">CRICOS {provider.providerCode}</Badge>
            <Badge>{published(provider.institutionType)}</Badge>
          </div>
          <p className="mt-3 text-muted-foreground">{locationLine(provider)}</p>
        </div>
        <Button
          type="button"
          variant={selected ? "secondary" : "outline"}
          disabled={!selected && compareFull}
          onClick={onToggle}
        >
          {selected ? "Remove from compare" : compareFull ? "Compare is full" : "Add to compare"}
        </Button>
      </div>

      <dl className="mt-8 max-w-2xl">
        <Fact label="Trading name">{published(provider.tradingName)}</Fact>
        <Fact label="Institution capacity">{formatCount(provider.institutionCapacity)}</Fact>
        <Fact label="Active courses">{formatCount(provider.activeCourseCount)}</Fact>
        <Fact label="All courses in the snapshot">{formatCount(provider.courseCount)}</Fact>
        <Fact label="Website">{published(provider.website)}</Fact>
        <Fact label="Snapshot date">{formatSnapshot(provider.snapshotDate) ?? "Not published"}</Fact>
      </dl>
      {href && provider.website && (
        <p className="mt-4">
          <a
            className="font-semibold text-primary underline-offset-4 hover:underline"
            href={href}
            target="_blank"
            rel="noreferrer"
          >
            Open {provider.website}
          </a>
        </p>
      )}

      <section className="mt-10 max-w-2xl">
        <h2 className="font-serif text-2xl font-semibold">Courses by level</h2>
        {levels.length === 0 ? (
          <p className="mt-3 text-sm">Not published</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
            {levels.map(([level, count]) => (
              <li key={level} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <span>{level}</span>
                <span className="font-semibold tabular-nums">{formatCount(count)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  )
}
