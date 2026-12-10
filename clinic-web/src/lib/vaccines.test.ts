import { describe, expect, test } from 'vitest'
import { calcNextDue } from './vaccines'

describe('calcNextDue', () => {
  test('3-week booster', () => {
    expect(calcNextDue('2026-12-09', { label: '3 weeks', amount: 3, unit: 'weeks' })).toBe('2026-12-30')
  })

  test('1-month vaccine given Jan 31 is due Feb 28, not March', () => {
    expect(calcNextDue('2026-01-31', { label: '1 month', amount: 1, unit: 'months' })).toBe('2026-02-28')
  })

  test('1-year vaccine given on leap day is due Feb 28 the next year', () => {
    expect(calcNextDue('2024-02-29', { label: '1 year', amount: 1, unit: 'years' })).toBe('2025-02-28')
  })

  test('3-year rabies keeps the same day of the month', () => {
    expect(calcNextDue('2026-06-15', { label: '3 years', amount: 3, unit: 'years' })).toBe('2029-06-15')
  })

  test('crosses into the next year', () => {
    expect(calcNextDue('2026-11-20', { label: '2 months', amount: 2, unit: 'months' })).toBe('2027-01-20')
  })
})