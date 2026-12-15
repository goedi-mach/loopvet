import { describe, expect, it } from 'vitest'
import { ageColumns, ageFormFields, ageInMonths, ageInputProblem, formatAge } from './petAge'

const today = new Date(2026, 11, 15) // Dec 15, 2026
const none = { age: '', age_unit: 'years', birth_year: '', birth_month: '' }

describe('ageColumns', () => {
  it('turns an age into an estimated birth month', () => {
    expect(ageColumns({ ...none, age: '2' }, today)).toMatchObject({ birth_year: 2024, birth_month: 12, birth_estimated: true, age: 2 })
    expect(ageColumns({ ...none, age: '3', age_unit: 'months' }, today)).toMatchObject({ birth_year: 2026, birth_month: 9 })
    expect(ageColumns({ ...none, age: '1.5' }, today)).toMatchObject({ birth_year: 2025, birth_month: 6 })
  })
  it('prefers the birth date when both are filled in', () => {
    expect(ageColumns({ age: '5', age_unit: 'years', birth_year: '2023', birth_month: '4' }, today)).toEqual({
      age: null, age_unit: 'years', birth_year: 2023, birth_month: 4, birth_estimated: false,
    })
  })
  it('keeps the month optional', () => {
    expect(ageColumns({ ...none, birth_year: '2020' }, today)).toMatchObject({ birth_year: 2020, birth_month: null })
  })
  it('saves nothing when both are empty', () => {
    expect(ageColumns(none, today)).toMatchObject({ age: null, birth_year: null, birth_estimated: false })
  })
})

describe('ageInMonths / formatAge', () => {
  const pet = { birth_year: 2024, birth_month: 12, birth_estimated: true, age: 2, age_unit: 'years' }
  it('counts up as time passes', () => {
    expect(formatAge(pet, undefined, today)).toBe('2 yrs')
    expect(formatAge(pet, undefined, new Date(2027, 11, 1))).toBe('3 yrs')
  })
  it('shows months under a year, singular forms too', () => {
    expect(formatAge({ ...pet, birth_year: 2026, birth_month: 11 }, undefined, today)).toBe('1 mo')
    expect(formatAge({ ...pet, birth_year: 2026, birth_month: 4 }, undefined, today)).toBe('8 mos')
    expect(formatAge({ ...pet, birth_year: 2025, birth_month: 12 }, undefined, today)).toBe('1 yr')
  })
  it('falls back to an old fixed age', () => {
    expect(ageInMonths({ birth_year: null, birth_month: null, birth_estimated: false, age: 6, age_unit: 'months' }, today)).toBe(6)
  })
})

describe('ageInputProblem', () => {
  it('catches a month without a year, bad years and future dates', () => {
    expect(ageInputProblem({ ...none, birth_month: '3' }, today)).toBe('month-without-year')
    expect(ageInputProblem({ ...none, birth_year: '26' }, today)).toBe('bad-year')
    expect(ageInputProblem({ ...none, birth_year: '2027' }, today)).toBe('bad-year')
    expect(ageInputProblem({ ...none, birth_year: '2026', birth_month: '12' }, today)).toBe('')
  })
})

describe('ageFormFields', () => {
  it('shows a real birth date, or today\'s age for an estimate', () => {
    expect(ageFormFields({ birth_year: 2023, birth_month: 4, birth_estimated: false, age: null, age_unit: 'years' }, today).birth_year).toBe('2023')
    expect(ageFormFields({ birth_year: 2026, birth_month: 3, birth_estimated: true, age: 6, age_unit: 'months' }, today)).toMatchObject({ age: '9', age_unit: 'months' })
  })
})
