import type { Client, Pet, Vaccination } from '../types'

// The state's electronic rabies file (Animal Control / OnBase): a plain .txt file,
// TAB-separated, no header row, one rabies vaccine per line, 22 columns in this order.
// An empty value is still an empty column. Breed and color are ACE codes, not words.
export const STATE_COLUMNS = [
  'Vacc Date', 'Tag Number', 'Owner Last Name', 'Owner First Name', 'Phone 1', 'Phone 2',
  'Address 1', 'Address 2', 'City', 'Zip', 'Animal Name', 'Species', 'Sex',
  'Breed Code 1', 'Breed Code 2', 'Color Code', 'Size', 'Account #', 'Expiration Date',
  'Microchip', 'Producer', 'Serial #',
] as const

export type ExportClient = Pick<Client, 'id' | 'name' | 'phone' | 'street' | 'address' | 'city' | 'zip'>
export type ExportRow = Vaccination & { pets: (Pet & { clients: ExportClient | null }) | null }

export interface StateLine {
  id: string
  values: string[] // one per STATE_COLUMNS entry
  issues: string[] // what's missing or doubtful, for staff to check before sending
}

// No tabs or line breaks inside a value (they would break the columns)
const clean = (s: string | number | null | undefined) => String(s ?? '').replace(/[\t\r\n]+/g, ' ').trim()

// 2026-03-15 → 03/15/26
export function mmddyy(iso: string | null | undefined) {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  return y && m && d ? `${m}/${d}/${y.slice(2)}` : ''
}

// Owners are stored as one name: the last word is the last name, the rest the first name
export function splitName(full: string | null | undefined): { last: string; first: string } {
  const parts = clean(full).split(/\s+/).filter(Boolean)
  if (parts.length < 2) return { last: parts[0] || '', first: '' }
  return { last: parts[parts.length - 1], first: parts.slice(0, -1).join(' ') }
}

// Digits only; a leading US country code 1 is dropped
export function phoneDigits(p: string | null | undefined) {
  const d = (p || '').replace(/\D/g, '')
  return d.length === 11 && d.startsWith('1') ? d.slice(1) : d
}

// M, F, MN (male neutered), FS (female spayed), U (unknown)
export function sexCode(sex: string | null | undefined, altered: string | null | undefined) {
  const fixed = altered === 'yes'
  if (sex === 'male') return fixed ? 'MN' : 'M'
  if (sex === 'female') return fixed ? 'FS' : 'F'
  return 'U'
}

// S under 20 lbs, M 20–50, L over 50, U unknown (same split as the rabies certificate)
export function sizeCode(weight: number | null | undefined) {
  if (weight == null || isNaN(Number(weight))) return 'U'
  const w = Number(weight)
  return w < 20 ? 'S' : w <= 50 ? 'M' : 'L'
}

export const speciesWord = (s: string | null | undefined) => (s === 'dog' ? 'Dog' : s === 'cat' ? 'Cat' : 'Unk')

// The rabies tag number without spaces or dashes (older records kept it in serial_number)
export const tagNumber = (r: Pick<Vaccination, 'rabies_tag_number' | 'serial_number'>) =>
  clean(r.rabies_tag_number || r.serial_number).replace(/[\s-]/g, '')

// The vaccine maker's code. Older records have no maker saved, only the product name.
export function producerCode(r: Pick<Vaccination, 'manufacturer' | 'product_name'>) {
  const m = clean(r.manufacturer).toUpperCase()
  if (m) return m
  const p = clean(r.product_name).toLowerCase()
  if (p.includes('rabvac')) return 'ELA'
  if (p.includes('imrab')) return 'BOE'
  return ''
}

export function buildStateLine(r: ExportRow, providerAccount: string | null | undefined): StateLine {
  const pet = r.pets
  const owner = pet?.clients || null
  const name = splitName(owner?.name)
  const issues: string[] = []

  const tag = tagNumber(r)
  const producer = producerCode(r)
  if (!pet || !owner) issues.push(`No ${pet ? 'owner' : 'pet'} on file`)
  if (!tag) issues.push('No tag number')
  if (pet && !pet.ace_confirmed) issues.push('ACE breed/color not confirmed')
  if (pet && !pet.ace_breed_code) issues.push('No ACE breed code')
  if (pet && !pet.ace_color_code) issues.push('No ACE color code')
  if (!producer) issues.push('Vaccine maker unknown')
  if (owner && !clean(owner.street || owner.address)) issues.push('No address')
  if (owner && !clean(owner.zip)) issues.push('No ZIP')
  if (!clean(providerAccount)) issues.push('No provider account # (Settings)')

  const values = [
    mmddyy(r.date_given),
    tag,
    name.last,
    name.first,
    phoneDigits(owner?.phone),
    '', // Phone 2: we keep one number
    clean(owner?.street || owner?.address),
    '', // Address 2: apartment etc. is part of the street line
    clean(owner?.city),
    clean(owner?.zip),
    clean(pet?.name),
    speciesWord(pet?.species),
    sexCode(pet?.sex, pet?.altered),
    clean(pet?.ace_breed_code),
    '', // Breed Code 2
    clean(pet?.ace_color_code),
    sizeCode(pet?.weight),
    clean(providerAccount),
    mmddyy(r.next_due),
    clean(pet?.microchip_number).replace(/\s/g, ''),
    producer,
    clean(r.lot_number),
  ]
  return { id: r.id, values, issues }
}

// The file's text: tab-separated, no header, Windows line endings (opens cleanly in Notepad)
export const toStateFile = (lines: StateLine[]) => lines.map((l) => l.values.join('\t')).join('\r\n') + '\r\n'
