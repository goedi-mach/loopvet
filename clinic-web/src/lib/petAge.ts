import type { Pet } from '../types'

// A pet's age is kept as a birth month and year, so it counts up on its own as time passes.
// People can register with a birth date (year required, month optional) or with an age.
// An age is turned into an estimated birth month, counted back from the day it was entered.
// If both are filled in, the birth date wins.

export const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

// Oldest birth year a form accepts, counted back from this year
const MAX_AGE_YEARS = 30

// The age and birth date fields of a form, as typed
export interface AgeInputs {
  age: string
  age_unit: string
  birth_year: string
  birth_month: string
}

type AgeSource = Pick<Pet, 'birth_year' | 'birth_month' | 'birth_estimated' | 'age' | 'age_unit'>

export interface AgeColumns {
  age: number | null
  age_unit: string
  birth_year: number | null
  birth_month: number | null
  birth_estimated: boolean
}

export type AgeProblem = '' | 'month-without-year' | 'bad-year' | 'future'

// What's wrong with the birth date fields, if anything ('' = fine, including both left empty)
export function ageInputProblem(v: AgeInputs, today = new Date()): AgeProblem {
  const y = v.birth_year.trim()
  if (!y) return v.birth_month ? 'month-without-year' : ''
  const year = Number(y)
  const thisYear = today.getFullYear()
  if (!/^\d{4}$/.test(y) || year < thisYear - MAX_AGE_YEARS || year > thisYear) return 'bad-year'
  if (v.birth_month && year === thisYear && Number(v.birth_month) > today.getMonth() + 1) return 'future'
  return ''
}

export const AGE_PROBLEM_TEXT: Record<Exclude<AgeProblem, ''>, { en: string; es: string }> = {
  'month-without-year': { en: 'Please add the birth year (the month is optional).', es: 'Agregue el año de nacimiento (el mes es opcional).' },
  'bad-year': { en: 'Please check the birth year.', es: 'Revise el año de nacimiento.' },
  future: { en: 'The birth date is in the future.', es: 'La fecha de nacimiento está en el futuro.' },
}

// The columns to save for these fields. The birth date wins over the age when both are filled in.
export function ageColumns(v: AgeInputs, today = new Date()): AgeColumns {
  if (v.birth_year.trim()) {
    return {
      age: null,
      age_unit: 'years',
      birth_year: Number(v.birth_year),
      birth_month: v.birth_month ? Number(v.birth_month) : null,
      birth_estimated: false,
    }
  }
  const age = v.age.trim() === '' ? NaN : Number(v.age)
  if (isNaN(age) || age < 0) {
    return { age: null, age_unit: 'years', birth_year: null, birth_month: null, birth_estimated: false }
  }
  const unit = v.age_unit === 'months' ? 'months' : 'years'
  const months = unit === 'months' ? Math.round(age) : Math.round(age * 12)
  const born = new Date(today.getFullYear(), today.getMonth() - months, 1)
  return { age, age_unit: unit, birth_year: born.getFullYear(), birth_month: born.getMonth() + 1, birth_estimated: true }
}

// Age today in whole months, or null if unknown. A birth year with no month counts from mid-year.
// Old records that only have a fixed age fall back to it.
export function ageInMonths(p: AgeSource, today = new Date()): number | null {
  if (p.birth_year) {
    const month = p.birth_month ?? 7
    return Math.max(0, (today.getFullYear() - p.birth_year) * 12 + (today.getMonth() + 1 - month))
  }
  if (p.age != null) return p.age_unit === 'months' ? Math.round(p.age) : Math.round(p.age * 12)
  return null
}

export interface AgeWords {
  yr: string
  yrs: string
  mo: string
  mos: string
}
export const AGE_WORDS_EN: AgeWords = { yr: 'yr', yrs: 'yrs', mo: 'mo', mos: 'mos' }
export const AGE_WORDS_ES: AgeWords = { yr: 'año', yrs: 'años', mo: 'mes', mos: 'meses' }

// "8 mos", "1 yr", "3 yrs" (or null if the age is unknown)
export function formatAge(p: AgeSource, words: AgeWords = AGE_WORDS_EN, today = new Date()): string | null {
  const m = ageInMonths(p, today)
  if (m == null) return null
  if (m < 12) return `${m} ${m === 1 ? words.mo : words.mos}`
  const y = Math.floor(m / 12)
  return `${y} ${y === 1 ? words.yr : words.yrs}`
}

// Fills an edit form: a real birth date as entered; otherwise today's age (months under 2 years)
export function ageFormFields(p: AgeSource, today = new Date()): AgeInputs {
  if (p.birth_year && !p.birth_estimated) {
    return { age: '', age_unit: 'years', birth_year: String(p.birth_year), birth_month: p.birth_month ? String(p.birth_month) : '' }
  }
  const m = ageInMonths(p, today)
  if (m == null) return { age: '', age_unit: 'years', birth_year: '', birth_month: '' }
  if (m < 24) return { age: String(m), age_unit: 'months', birth_year: '', birth_month: '' }
  return { age: String(Math.floor(m / 12)), age_unit: 'years', birth_year: '', birth_month: '' }
}

// True when the age or birth date fields differ (so an untouched estimate isn't re-estimated on save)
export function ageInputsChanged(a: AgeInputs, b: AgeInputs) {
  return a.age !== b.age || a.age_unit !== b.age_unit || a.birth_year !== b.birth_year || a.birth_month !== b.birth_month
}
