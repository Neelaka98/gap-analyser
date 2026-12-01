'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { Bullet, Override, Row } from './report'
import { createClient } from './supabase/browser'

export type SavedCv = { id: string; title: string; bullets: Bullet[]; updated_at: string }
export type SavedReport = {
  id: string
  cv_id: string | null
  title: string
  posting: string
  bullets: Bullet[]
  rows: Row[]
  overrides: Record<string, Override>
  dropped: { lines: number; citations: number } | null
  created_at: string
}

// Created on first use, so importing this module without Supabase keys does not break the signed-out app.
let client: ReturnType<typeof createClient> | undefined
export const supabase = () => (client ??= createClient())

// Without keys (a fresh clone, fork pull requests) the app runs signed out only.
export const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

// Supabase returns { data, error } and does not throw; TanStack Query needs a throw to enter its error state.
async function unwrap<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data as T
}

export const reportTitle = (posting: string) =>
  (posting.split('\n').find((line) => line.trim()) ?? 'Untitled posting').trim().slice(0, 120)

export function useUser() {
  const [state, setState] = useState<{ user: { id: string; email: string } | null; loading: boolean }>({
    user: null,
    loading: hasSupabase,
  })
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!hasSupabase) return
    const { data } = supabase().auth.onAuthStateChange((_event, session) => {
      const user = session?.user
      setState({ user: user ? { id: user.id, email: user.email ?? '' } : null, loading: false })
      // Another account's rows must not survive a sign-out in the cache.
      if (!user) queryClient.removeQueries({ queryKey: ['saved'] })
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])
  return state
}

export const useCvs = (enabled: boolean) =>
  useQuery({
    queryKey: ['saved', 'cvs'],
    enabled,
    queryFn: () =>
      unwrap<SavedCv[]>(supabase().from('cvs').select('id,title,bullets,updated_at').order('updated_at', { ascending: false })),
  })

export function useSaveCv() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (cv: { id?: string; title: string; bullets: Bullet[] }) =>
      unwrap<SavedCv>(
        cv.id
          ? supabase().from('cvs').update({ title: cv.title, bullets: cv.bullets }).eq('id', cv.id).select().single()
          : supabase().from('cvs').insert({ title: cv.title, bullets: cv.bullets }).select().single(),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'cvs'] }),
  })
}

export function useDeleteCv() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase().from('cvs').delete().eq('id', id).select('id')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'cvs'] }),
  })
}

export const useReports = (enabled: boolean) =>
  useQuery({
    queryKey: ['saved', 'reports'],
    enabled,
    queryFn: () =>
      unwrap<Pick<SavedReport, 'id' | 'title' | 'rows' | 'overrides' | 'created_at'>[]>(
        supabase().from('reports').select('id,title,rows,overrides,created_at').order('created_at', { ascending: false }),
      ),
  })

export const savedReportQuery = (id: string) => ({
  queryKey: ['saved', 'report', id],
  queryFn: () => unwrap<SavedReport>(supabase().from('reports').select('*').eq('id', id).single()),
  // A missing or foreign id is final; retrying only delays the message.
  retry: false,
})

export const useSavedReport = (id: string, enabled: boolean) => useQuery({ ...savedReportQuery(id), enabled })

export function useSaveReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (report: Omit<SavedReport, 'id' | 'created_at' | 'overrides'>) =>
      unwrap<{ id: string }>(supabase().from('reports').insert(report).select('id').single()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'reports'] }),
  })
}

export function useSetOverrides() {
  const queryClient = useQueryClient()
  return useMutation({
    // Each write sends the whole overrides object, so two in flight could land out of order; one at a time.
    scope: { id: 'overrides' },
    mutationFn: ({ id, overrides }: { id: string; overrides: Record<string, Override> }) =>
      unwrap(supabase().from('reports').update({ overrides }).eq('id', id).select('id').single()),
    // Callers keep their own copy of the edits, so only the list's counts need refreshing.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'reports'] }),
  })
}

export function useDeleteReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase().from('reports').delete().eq('id', id).select('id')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'reports'] }),
  })
}

