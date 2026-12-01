import { z } from 'zod'
import raw from '@/data/postings-2026-11-06.json'

const pct = z.number().int().min(0).max(100)
const count = z.number().int().min(0)

const trackSchema = z.object({
  id: z.enum(['designer', 'frontend']),
  label: z.string(),
  postings: count,
  requirements: z
    .array(z.object({ label: z.string(), share: pct, required: pct, preferred: pct, overCounts: z.boolean() }))
    .min(20),
  regions: z
    .array(
      z.object({
        region: z.string(),
        postings: count,
        asks: z.array(z.object({ label: z.string(), share: pct })).min(1),
      }),
    )
    .length(6),
})

const schema = z.object({
  reviewDate: z.iso.date(),
  postedSince: z.iso.date(),
  total: count,
  tracks: z.array(trackSchema).length(2),
  regions: z.array(z.object({ region: z.string(), designer: count, frontend: count, total: count })),
  titleGroups: z.array(z.object({ label: z.string(), postings: count })),
  sources: z.array(z.object({ label: z.string(), kept: count })),
})

export type Postings = z.infer<typeof schema>
export type Track = Postings['tracks'][number]
export type TrackId = Track['id']

// Parsed at import so a malformed data file fails the build, not a visitor's page load.
export const postings: Postings = schema.parse(raw)

export const pickTrack = (value: string | undefined): Track =>
  postings.tracks.find((t) => t.id === value) ?? postings.tracks[0]

export const pickRegion = (track: Track, value: string | undefined) =>
  track.regions.find((r) => r.region === value) ?? null
