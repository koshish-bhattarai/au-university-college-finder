import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import { CompareProvider } from "@/context/compare"
import { ComparePage } from "@/pages/compare"
import { DetailPage } from "@/pages/detail"
import { DirectoryPage } from "@/pages/directory"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CompareProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<DirectoryPage />} />
            <Route path="/providers/:code" element={<DetailPage />} />
            <Route path="/compare" element={<ComparePage />} />
          </Routes>
        </BrowserRouter>
      </CompareProvider>
    </QueryClientProvider>
  )
}
