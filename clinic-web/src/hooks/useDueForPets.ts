import { useEffect, useState } from 'react'
import { sbGet } from '../lib/api'
import { computeDue, type DueRow } from '../lib/due'
import { typesForSpecies, useVaccineTypes } from '../lib/vaccines'
import type { Pet, Vaccination, VaccineDeferral } from '../types'

// What's due for each pet, keyed by pet id (null while loading).
// Loads every pet's records in two requests. Change reloadKey to load again.
export function useDueForPets(pets: Pet[] | null, reloadKey: unknown = 0): Record<string, DueRow[]> | null {
  const types = useVaccineTypes()
  const [due, setDue] = useState<Record<string, DueRow[]> | null>(null)

  // A plain-text summary of the pets, so a new array with the same pets doesn't reload
  const petsKey = (pets || [])
    .filter((p) => !p.archived)
    .map((p) => `${p.id}:${p.species || ''}`)
    .join(',')

  useEffect(() => {
    if (!types || !petsKey) return
    const list = petsKey.split(',').map((s) => {
      const [id, species] = s.split(':')
      return { id, species }
    })
    const ids = list.map((p) => p.id).join(',')
    let cancelled = false
    Promise.all([
      sbGet<Vaccination[]>(`vaccinations?pet_id=in.(${ids})&order=date_given.desc&select=pet_id,vaccine_name,date_given,next_due`),
      sbGet<VaccineDeferral[]>(`vaccine_deferrals?pet_id=in.(${ids})&resolved_on=is.null&select=pet_id,vaccine,deferred_on`),
    ])
      .then(([records, flags]) => {
        if (cancelled) return
        const out: Record<string, DueRow[]> = {}
        for (const p of list) {
          const required = typesForSpecies(types, p.species).map((t) => t.label)
          out[p.id] = computeDue(
            required,
            records.filter((r) => r.pet_id === p.id),
            flags.filter((f) => f.pet_id === p.id)
          )
        }
        setDue(out)
      })
      .catch(() => {
        if (!cancelled) setDue({})
      })
    return () => {
      cancelled = true
    }
  }, [types, petsKey, reloadKey])

  return due
}