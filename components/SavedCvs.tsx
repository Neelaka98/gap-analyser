'use client'

import { useCvs, useDeleteCv, useSaveCv, type SavedCv } from '@/lib/queries'
import type { Bullet } from '@/lib/report'

type Props = {
  bullets: Bullet[]
  title: string
  onTitleChange: (title: string) => void
  loaded: SavedCv | null
  onLoad: (cv: SavedCv | null) => void
}

const friendly = (message: string) =>
  message.includes('row cap') ? 'You have 20 saved CVs. Delete one to save another.' : message

export function SavedCvs({ bullets, title, onTitleChange, loaded, onLoad }: Props) {
  const cvs = useCvs(true)
  const save = useSaveCv()
  const remove = useDeleteCv()
  const edited =
    loaded !== null && (title !== loaded.title || JSON.stringify(bullets) !== JSON.stringify(loaded.bullets))
  const canSave = title.trim().length > 0 && bullets.length > 0 && !save.isPending
  const error = save.error ?? remove.error

  return (
    <section aria-labelledby="saved-cvs-heading">
      <h2 id="saved-cvs-heading">Load or save a CV</h2>
      <label htmlFor="saved-cvs">Saved CVs</label>
      <select
        id="saved-cvs"
        value={loaded?.id ?? ''}
        onChange={(e) => onLoad(cvs.data?.find((cv) => cv.id === e.target.value) ?? null)}
      >
        <option value="">Unsaved CV</option>
        {cvs.data?.map((cv) => (
          <option key={cv.id} value={cv.id}>
            {cv.title}
          </option>
        ))}
      </select>
      <label htmlFor="cv-title">CV title</label>
      <input id="cv-title" type="text" maxLength={80} value={title} onChange={(e) => onTitleChange(e.target.value)} />
      <p>
        {loaded === null && (
          <button type="button" disabled={!canSave} onClick={() => save.mutate({ title: title.trim(), bullets }, { onSuccess: onLoad })}>
            Save CV
          </button>
        )}
        {edited && (
          <button
            type="button"
            disabled={!canSave}
            onClick={() => save.mutate({ id: loaded.id, title: title.trim(), bullets }, { onSuccess: onLoad })}
          >
            Update saved CV
          </button>
        )}{' '}
        {loaded !== null && (
          <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(loaded.id, { onSuccess: () => onLoad(null) })}>
            Delete saved CV
          </button>
        )}
      </p>
      <p role="status">{save.isSuccess ? 'CV saved.' : ''}</p>
      {error && (
        <p className="field-error" role="alert">
          {friendly(error.message)}
        </p>
      )}
    </section>
  )
}
