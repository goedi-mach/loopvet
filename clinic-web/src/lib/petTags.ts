// Quick tags volunteers can put on a pet. Shown on screen only (never on printouts or emails).
// The database stores the key; change the emoji or label here any time.
export interface PetTag {
  key: string
  emoji: string
  label: string
}

export const PET_TAGS: PetTag[] = [
  { key: 'reactive', emoji: '🌶️', label: 'Reactive / spicy' },
  { key: 'fearful', emoji: '😿', label: 'Fearful / shy' },
  { key: 'medical', emoji: '🩺', label: 'Medical concern' },
  { key: 'muzzle', emoji: '🧤', label: 'Needs muzzle' },
]

// The tag definitions for a pet's saved keys, in the order above (unknown keys are skipped)
export function tagsFor(keys: string[] | null | undefined): PetTag[] {
  const set = new Set(keys || [])
  return PET_TAGS.filter((t) => set.has(t.key))
}
