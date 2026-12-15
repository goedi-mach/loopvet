import type { Pet } from '../types'
import { ageColumns, ageFormFields, ageInputProblem, ageInputsChanged, AGE_PROBLEM_TEXT } from './petAge'

export interface PetFormValues {
  name: string
  species: string
  breed: string
  age: string
  age_unit: string
  birth_year: string
  birth_month: string
  weight: string
  sex: string
  altered: string
  microchipped: string
  microchip_number: string
  colors_markings: string
}

export const emptyPet: PetFormValues = {
  name: '',
  species: '',
  breed: '',
  age: '',
  age_unit: 'years',
  birth_year: '',
  birth_month: '',
  weight: '',
  sex: 'unknown',
  altered: 'unknown',
  microchipped: 'unknown',
  microchip_number: '',
  colors_markings: '',
}

export function petToForm(p: Pet): PetFormValues {
  return {
    name: p.name || '',
    species: p.species || '',
    breed: p.breed || '',
    ...ageFormFields(p),
    weight: p.weight != null ? String(p.weight) : '',
    sex: p.sex || 'unknown',
    altered: p.altered || 'unknown',
    microchipped: p.microchipped || 'unknown',
    microchip_number: p.microchip_number || '',
    colors_markings: p.colors_markings || '',
  }
}

// English message for a problem with the birth date fields, or ''
export function ageMessage(v: PetFormValues) {
  const problem = ageInputProblem(v)
  return problem ? AGE_PROBLEM_TEXT[problem].en : ''
}

// Columns to save. Pass the original pet when editing: if the age fields weren't touched they
// are left out, so an estimated birth date isn't re-estimated every time the pet is saved.
export function formToPayload(v: PetFormValues, original?: Pet) {
  const ageTouched = !original || ageInputsChanged(v, ageFormFields(original))
  return {
    ...(ageTouched ? ageColumns(v) : {}),
    name: v.name.trim(),
    species: v.species,
    breed: v.breed.trim() || null,
    weight: v.weight ? +v.weight : null,
    sex: v.sex || 'unknown',
    altered: v.altered || 'unknown',
    microchipped: v.microchipped || 'unknown',
    microchip_number: v.microchip_number.trim() || null,
    colors_markings: v.colors_markings.trim() || null,
  }
}