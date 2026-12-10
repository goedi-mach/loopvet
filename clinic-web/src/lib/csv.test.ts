import { describe, expect, test } from 'vitest'
import { csvCell } from './csv'

describe('csvCell', () => {
  test('wraps plain text in quotes', () => {
    expect(csvCell('Otto')).toBe('"Otto"')
  })

  test('doubles quotes inside the text', () => {
    expect(csvCell('Otto "the cat"')).toBe('"Otto ""the cat"""')
  })

  test('keeps commas and line breaks inside one cell', () => {
    expect(csvCell('Chicago, IL')).toBe('"Chicago, IL"')
    expect(csvCell('line one\nline two')).toBe('"line one\nline two"')
  })

  test('turns empty values into an empty cell', () => {
    expect(csvCell(null)).toBe('""')
    expect(csvCell(undefined)).toBe('""')
  })

  test('turns numbers and booleans into text', () => {
    expect(csvCell(3)).toBe('"3"')
    expect(csvCell(false)).toBe('"false"')
  })

  test('keeps accents', () => {
    expect(csvCell('Gómez')).toBe('"Gómez"')
  })

  describe('blocks spreadsheet formulas', () => {
    test('text starting with =', () => {
      expect(csvCell('=HYPERLINK("http://evil.example")')).toBe(`"'=HYPERLINK(""http://evil.example"")"`)
    })

    test('text starting with @', () => {
      expect(csvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`)
    })

    test('text starting with + or - followed by a letter', () => {
      expect(csvCell('+cmd')).toBe(`"'+cmd"`)
      expect(csvCell('-cmd')).toBe(`"'-cmd"`)
    })
  })

  describe('leaves normal numbers and phone numbers alone', () => {
    test('negative numbers', () => {
      expect(csvCell('-5')).toBe('"-5"')
    })

    test('phone numbers starting with +', () => {
      expect(csvCell('+1 312 555 0100')).toBe('"+1 312 555 0100"')
      expect(csvCell('+1(312)555-0100')).toBe('"+1(312)555-0100"')
    })
  })
})