import { useEffect, useState } from 'react'

// ACE (rabies submission) breed and color codes. The lists live in the database
// (ace_breeds, ace_colors) and anyone can read them, so the public registration page uses them too.
export interface AceBreed {
  code: string
  name: string
  species: 'dog' | 'cat' | 'both'
}
export interface AceColor {
  code: string
  name: string
}
export interface AceLists {
  breeds: AceBreed[]
  colors: AceColor[]
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

// Loaded once per visit, with the anon key only (never a signed-in token), so it works on every page
let cached: Promise<AceLists> | null = null

async function getList<T>(path: string): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  })
  if (!res.ok) throw new Error('Could not load the ACE breed and color lists')
  return res.json()
}

export function loadAceLists(): Promise<AceLists> {
  if (!cached) {
    cached = Promise.all([
      getList<AceBreed[]>('ace_breeds?select=code,name,species&hidden=eq.false&order=name.asc'),
      getList<AceColor[]>('ace_colors?select=code,name&order=name.asc'),
    ])
      .then(([breeds, colors]) => ({ breeds, colors }))
      .catch((err) => {
        cached = null // try again next time
        throw err
      })
  }
  return cached
}

// The lists for a page (null while loading or if they couldn't be loaded)
export function useAceLists(): AceLists | null {
  const [lists, setLists] = useState<AceLists | null>(null)
  useEffect(() => {
    let cancelled = false
    loadAceLists()
      .then((l) => {
        if (!cancelled) setLists(l)
      })
      .catch(() => {
        // suggestions are a nice-to-have; forms still work without them
      })
    return () => {
      cancelled = true
    }
  }, [])
  return lists
}

// The breeds for a species (all of them when the species isn't picked yet)
export function breedsFor(lists: AceLists, species: string | null | undefined) {
  if (species !== 'dog' && species !== 'cat') return lists.breeds
  return lists.breeds.filter((b) => b.species === species || b.species === 'both')
}

export const aceBreedName = (lists: AceLists, code: string | null | undefined) =>
  (code && lists.breeds.find((b) => b.code === code)?.name) || null
export const aceColorName = (lists: AceLists, code: string | null | undefined) =>
  (code && lists.colors.find((c) => c.code === code)?.name) || null

// Find the code for what was picked or typed in a suggestion box: an ACE name or code
export function findAceCode<T extends { code: string; name: string }>(items: T[], text: string): string | null {
  const t = text.trim().toLowerCase()
  if (!t) return null
  return (items.find((i) => i.name.toLowerCase() === t) || items.find((i) => i.code.toLowerCase() === t))?.code ?? null
}

// The id of the suggestion list for a breed box (see AceSuggestions)
export const breedListId = (species: string | null | undefined) =>
  species === 'dog' || species === 'cat' ? `ace-breeds-${species}` : 'ace-breeds-all'
export const COLOR_LIST_ID = 'ace-colors'
