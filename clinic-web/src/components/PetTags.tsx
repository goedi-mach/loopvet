import { useState } from 'react'
import { sbPatch } from '../lib/api'
import { PET_TAGS, tagsFor } from '../lib/petTags'
import type { Pet } from '../types'

// The emojis for a pet's tags. Hover (or tap, on a tablet) shows what each one means.
export function PetTagBadges({ tags }: { tags: string[] | null | undefined }) {
  const list = tagsFor(tags)
  if (!list.length) return null
  return (
    <span className="pet-tags">
      {list.map((t) => (
        <span key={t.key} className="pet-tag" tabIndex={0} title={t.label} aria-label={t.label} data-label={t.label}>
          {t.emoji}
        </span>
      ))}
    </span>
  )
}

// Buttons to switch tags on and off for one pet. Each one saves right away.
export function PetTagPicker({ pet, onSaved }: { pet: Pet; onSaved: () => void | Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const current = pet.tags || []

  async function toggle(key: string) {
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key]
    setBusy(true)
    try {
      const rows = await sbPatch(`pets?id=eq.${pet.id}`, { tags: next })
      if (!rows.length) throw new Error('Could not save the tag')
      await onSaved()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not save the tag')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pet-tag-picker" onClick={(e) => e.stopPropagation()}>
      {PET_TAGS.map((t) => {
        const on = current.includes(t.key)
        return (
          <button
            key={t.key}
            type="button"
            className={on ? 'pet-tag-toggle on' : 'pet-tag-toggle'}
            aria-pressed={on}
            disabled={busy}
            onClick={() => toggle(t.key)}
          >
            {t.emoji} {t.label}
          </button>
        )
      })}
    </div>
  )
}
