import { describe, expect, it } from 'vitest'
import { buildStateLine, mmddyy, phoneDigits, producerCode, sexCode, sizeCode, splitName, STATE_COLUMNS, tagNumber, toStateFile, type ExportRow } from './rabiesExport'

const row = (over: Partial<ExportRow> = {}): ExportRow => ({
  id: 'v1', pet_id: 'p1', vaccine_name: 'Rabies 1 Year', lot_number: '18700', date_given: '2026-12-13', next_due: '2027-12-13',
  administered_by: null, rabies_tag_number: '61-282628', serial_number: null, colors_markings: null, product_name: 'IMRAB3',
  manufacturer: 'BOE', usda_duration: '1yr', dose_type: null, exp_date: null,
  pets: {
    id: 'p1', client_id: 'c1', name: 'Kali', species: 'dog', breed: 'rottie', age: null, age_unit: null, weight: 35, sex: 'female',
    altered: 'yes', microchipped: 'yes', microchip_number: '123 123 123', colors_markings: 'tan', archived: false, archive_reason: null,
    archive_note: null, photo_updated_at: null, tags: [], birth_year: null, birth_month: null, birth_estimated: false,
    ace_breed_code: 'ROT', ace_color_code: 'TAN', ace_confirmed: true, ace_confirmed_at: null,
    clients: { id: 'c1', name: 'Samantha Jo Williams', phone: '+1 (773) 555-0142', street: '12345 N. State Road Apt 2', address: null, city: 'Chicago', zip: '60643' },
  },
  ...over,
} as ExportRow)

describe('formatting', () => {
  it('formats dates, names, phones, sex, size, tags and makers', () => {
    expect(mmddyy('2026-03-05')).toBe('03/05/26')
    expect(splitName('Samantha Jo Williams')).toEqual({ last: 'Williams', first: 'Samantha Jo' })
    expect(splitName('Cher')).toEqual({ last: 'Cher', first: '' })
    expect(phoneDigits('+1 (773) 555-0142')).toBe('7735550142')
    expect([sexCode('male', 'yes'), sexCode('female', 'no'), sexCode('unknown', 'yes')]).toEqual(['MN', 'F', 'U'])
    expect([sizeCode(10), sizeCode(20), sizeCode(50), sizeCode(51), sizeCode(null)]).toEqual(['S', 'M', 'M', 'L', 'U'])
    expect(tagNumber({ rabies_tag_number: '61-282 628', serial_number: null })).toBe('61282628')
    expect(tagNumber({ rabies_tag_number: null, serial_number: '2026100' })).toBe('2026100')
    expect(producerCode({ manufacturer: null, product_name: 'Rabvac 3' })).toBe('ELA')
  })
})

describe('buildStateLine', () => {
  it('fills all 22 columns in the state order', () => {
    const line = buildStateLine(row(), '0179')
    expect(line.values).toHaveLength(STATE_COLUMNS.length)
    expect(line.values).toEqual([
      '12/13/26', '61282628', 'Williams', 'Samantha Jo', '7735550142', '', '12345 N. State Road Apt 2', '', 'Chicago', '60643',
      'Kali', 'Dog', 'FS', 'ROT', '', 'TAN', 'M', '0179', '12/13/27', '123123123', 'BOE', '18700',
    ])
    expect(line.issues).toEqual([])
  })
  it('flags what is missing', () => {
    const r = row({ rabies_tag_number: null })
    r.pets!.ace_confirmed = false
    const line = buildStateLine(r, '')
    expect(line.issues).toEqual(['No tag number', 'ACE breed/color not confirmed', 'No provider account # (Settings)'])
  })
  it('keeps tabs and line breaks out of values', () => {
    const r = row()
    r.pets!.name = 'Ka\tli\n'
    expect(buildStateLine(r, '1').values[10]).toBe('Ka li')
  })
})

describe('toStateFile', () => {
  it('is tab-separated with no header and CRLF line endings', () => {
    const text = toStateFile([buildStateLine(row(), '0179'), buildStateLine(row({ id: 'v2' }), '0179')])
    const lines = text.split('\r\n')
    expect(lines).toHaveLength(3) // two lines + final empty
    expect(lines[0].split('\t')).toHaveLength(22)
    expect(text.startsWith('12/13/26\t')).toBe(true)
  })
})
