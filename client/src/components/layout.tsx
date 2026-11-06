import { useQuery } from "@tanstack/react-query"
import { Link, NavLink } from "react-router-dom"
import type { ReactNode } from "react"
import { useCompare } from "@/context/compare"
import { fetchMeta } from "@/lib/api"
import { formatSnapshot } from "@/lib/format"
import { cn } from "@/lib/utils"

export function Layout({ children }: { children: ReactNode }) {
  const { codes } = useCompare()
  const meta = useQuery({ queryKey: ["meta"], queryFn: fetchMeta })
  const snapshot = formatSnapshot(meta.data?.snapshotDate)
  const compareHref = codes.length > 0 ? `/compare?codes=${codes.join(",")}` : "/compare"

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="group">
            <p className="font-serif text-xl leading-tight font-semibold tracking-tight text-primary">
              Australian University & College Finder
            </p>
            <p className="text-sm text-muted-foreground">CRICOS register, in plain language</p>
          </Link>
          <nav className="flex items-center gap-2 text-sm font-semibold">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn("rounded-md px-3 py-2", isActive ? "bg-secondary text-foreground" : "text-muted-foreground")
              }
            >
              Directory
            </NavLink>
            <NavLink
              to={compareHref}
              className={({ isActive }) =>
                cn("rounded-md px-3 py-2", isActive ? "bg-secondary text-foreground" : "text-muted-foreground")
              }
            >
              Compare{codes.length > 0 ? ` (${codes.length})` : ""}
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-border bg-card">
        <div className="mx-auto w-full max-w-5xl space-y-2 px-4 py-6 text-sm leading-relaxed text-muted-foreground">
          <p>
            {snapshot ? `Snapshot date: ${snapshot}. ` : null}
            Provider records are a snapshot of the Commonwealth Register of Institutions and Courses for Overseas
            Students (CRICOS), published by the Australian Government on{" "}
            <a className="underline" href="https://data.gov.au/data/dataset/cricos">
              data.gov.au
            </a>{" "}
            under the Creative Commons Attribution 2.5 Australia licence.
          </p>
          <p>
            This site is not the live register. For the current list, visit{" "}
            <a className="underline" href="https://cricos.education.gov.au">
              cricos.education.gov.au
            </a>
            .
          </p>
        </div>
      </footer>
    </div>
  )
}
