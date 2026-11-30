'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import type { AnalyseInput } from './report'
import { EMPTY_REPORT, fingerprint, runReport, type ReportState } from './runReport'

const REPORT_KEY = ['report'] as const

export function useReport() {
  const queryClient = useQueryClient()
  // The report lives in the query cache so phase 2 can swap this for a
  // server-backed query without touching the components.
  const { data } = useQuery({
    queryKey: REPORT_KEY,
    queryFn: () => EMPTY_REPORT,
    initialData: EMPTY_REPORT,
    // Both avoid Date.now() during render, which cacheComponents rejects at prerender.
    initialDataUpdatedAt: 0,
    staleTime: 'static',
  })
  const controller = useRef<AbortController | null>(null)

  const mutation = useMutation({
    mutationFn: async ({ input, apiKey }: { input: AnalyseInput; apiKey?: string }) => {
      controller.current?.abort()
      const current = new AbortController()
      controller.current = current
      queryClient.setQueryData<ReportState>(REPORT_KEY, {
        status: 'running',
        rows: [],
        fingerprint: fingerprint(input),
      })
      await runReport(
        input,
        current.signal,
        (patch) => queryClient.setQueryData<ReportState>(REPORT_KEY, (state) => patch(state ?? EMPTY_REPORT)),
        { apiKey },
      )
    },
  })

  return { report: data, run: mutation.mutate }
}
