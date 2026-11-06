import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

const STORAGE_KEY = "au-finder-compare"
const MAX_COMPARE = 3

type CompareContextValue = {
  codes: string[]
  setCodes: (codes: string[]) => void
  toggle: (code: string) => void
  has: (code: string) => boolean
  full: boolean
}

const CompareContext = createContext<CompareContextValue | null>(null)

export function parseCodes(value: string | null) {
  if (!value) return []
  const seen = new Set<string>()
  for (const part of value.split(",")) {
    const code = part.trim()
    if (!/^[A-Za-z0-9]{1,20}$/.test(code)) continue
    seen.add(code)
    if (seen.size === MAX_COMPARE) break
  }
  return [...seen]
}

function readStoredCodes() {
  try {
    return parseCodes(sessionStorage.getItem(STORAGE_KEY))
  } catch {
    return []
  }
}

export function CompareProvider({ children }: { children: ReactNode }) {
  const [codes, setCodesState] = useState<string[]>(readStoredCodes)

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, codes.join(","))
  }, [codes])

  const setCodes = useCallback((next: string[]) => {
    const parsed = parseCodes(next.join(","))
    setCodesState((current) => (current.join(",") === parsed.join(",") ? current : parsed))
  }, [])

  const toggle = useCallback((code: string) => {
    setCodesState((current) => {
      if (current.includes(code)) return current.filter((item) => item !== code)
      if (current.length >= MAX_COMPARE) return current
      return [...current, code]
    })
  }, [])

  const value = useMemo<CompareContextValue>(
    () => ({
      codes,
      setCodes,
      toggle,
      has: (code) => codes.includes(code),
      full: codes.length >= MAX_COMPARE,
    }),
    [codes, setCodes, toggle],
  )

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

export function useCompare() {
  const value = useContext(CompareContext)
  if (!value) throw new Error("useCompare must be used within CompareProvider")
  return value
}
