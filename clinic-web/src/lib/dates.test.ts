import { afterEach, describe, expect, test, vi } from 'vitest'
import { dayNumber, fmtNumeric, fmtShort, fmtTime, todayNumber, todayStr } from './dates'

afterEach(() => {
  vi.useRealTimers()
})

describe('todayStr', () => {
  test('uses the local date, even late in the evening', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 9, 22, 30)) // Dec 9, 10:30 PM local time
    expect(todayStr()).toBe('2026-12-09')
  })

  test('pads single-digit months and days with a zero', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 5, 9, 0)) // Jan 5
    expect(todayStr()).toBe('2026-01-05')
  })
})

describe('fmtTime', () => {
  test('morning time', () => {
    expect(fmtTime('09:30')).toBe('9:30 AM')
  })

  test('noon is 12 PM', () => {
    expect(fmtTime('12:00')).toBe('12:00 PM')
  })

  test('midnight is 12 AM', () => {
    expect(fmtTime('00:15')).toBe('12:15 AM')
  })

  test('afternoon time', () => {
    expect(fmtTime('14:05')).toBe('2:05 PM')
  })

  test('ignores seconds from the database', () => {
    expect(fmtTime('13:45:00')).toBe('1:45 PM')
  })
})

describe('dayNumber', () => {
  test('the day after is exactly one more', () => {
    expect(dayNumber('2026-12-10') - dayNumber('2026-12-09')).toBe(1)
  })

  test('counts across the end of February in a leap year', () => {
    expect(dayNumber('2024-03-01') - dayNumber('2024-02-28')).toBe(2)
  })

  test('a full year apart is 365 days', () => {
    expect(dayNumber('2027-06-15') - dayNumber('2026-06-15')).toBe(365)
  })
})

describe('todayNumber', () => {
  test('matches dayNumber for today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 9, 22, 30))
    expect(todayNumber()).toBe(dayNumber('2026-12-09'))
  })
})

describe('fmtShort', () => {
  test('formats a date like "Dec 9, 2026"', () => {
    expect(fmtShort('2026-12-09')).toBe('Dec 9, 2026')
  })

  test('shows a dash when there is no date', () => {
    expect(fmtShort(null)).toBe('—')
  })
})

describe('fmtNumeric', () => {
  test('formats a date as MM/DD/YYYY', () => {
    expect(fmtNumeric('2026-01-05')).toBe('01/05/2026')
  })

  test('returns empty text when there is no date', () => {
    expect(fmtNumeric(null)).toBe('')
  })
})