import { sbGetAll } from './api'

// Income and population figures for the ZIP codes a clinic serves (the
// zip_demographics table). Reports shows them next to client counts; admins
// upload them as a CSV in Settings → Reports.
export interface ZipDemo {
  zip: string
  med_income: number
  pct_poverty: number
  pct_hispanic: number
  pct_black: number
}

// CSV columns, in order. The download uses them as its header row.
export const ZIP_CSV_COLUMNS = ['zip', 'med_income', 'pct_poverty', 'pct_hispanic', 'pct_black'] as const

export async function loadZipDemo(): Promise<Record<string, ZipDemo>> {
  const rows = await sbGetAll<ZipDemo>(
    'zip_demographics?select=zip,med_income,pct_poverty,pct_hispanic,pct_black&order=zip.asc'
  )
  const out: Record<string, ZipDemo> = {}
  for (const r of rows) {
    out[r.zip] = {
      zip: r.zip,
      med_income: Number(r.med_income),
      pct_poverty: Number(r.pct_poverty),
      pct_hispanic: Number(r.pct_hispanic),
      pct_black: Number(r.pct_black),
    }
  }
  return out
}

// Split one CSV line into cells, honoring "quoted, cells"
function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') {
        quoted = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      quoted = true
    } else if (ch === ',') {
      cells.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  cells.push(cur)
  return cells.map((c) => c.trim())
}

// "$61,089" -> 61089, "13.4%" -> 13.4; NaN when it isn't a number
const toNumber = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(/[$,%\s]/g, '')))

// Read an uploaded CSV. A header row is optional; columns must be in ZIP_CSV_COLUMNS order.
export function parseZipCsv(text: string): { rows: ZipDemo[]; errors: string[] } {
  const rows: ZipDemo[] = []
  const errors: string[] = []
  const seen = new Set<string>()
  const lines = text.replace(/^﻿/, '').split(/\r?\n/)
  lines.forEach((line, idx) => {
    if (!line.trim()) return
    const cells = splitCsvLine(line)
    const zip = cells[0].replace(/^'/, '')
    if (idx === 0 && !/^\d/.test(zip)) return // header row
    const where = `Line ${idx + 1}`
    if (!/^\d{5}$/.test(zip)) {
      errors.push(`${where}: “${cells[0]}” isn't a 5-digit ZIP code`)
      return
    }
    const [inc, pov, his, blk] = [1, 2, 3, 4].map((i) => toNumber(cells[i] ?? ''))
    if ([inc, pov, his, blk].some((n) => Number.isNaN(n))) {
      errors.push(`${where} (${zip}): needs 4 numbers after the ZIP code`)
      return
    }
    if (inc < 0 || [pov, his, blk].some((n) => n < 0 || n > 100)) {
      errors.push(`${where} (${zip}): income can't be negative, and percentages must be 0–100`)
      return
    }
    if (seen.has(zip)) {
      errors.push(`${where}: ${zip} appears more than once`)
      return
    }
    seen.add(zip)
    rows.push({
      zip,
      med_income: Math.round(inc),
      pct_poverty: Math.round(pov * 10) / 10,
      pct_hispanic: Math.round(his * 10) / 10,
      pct_black: Math.round(blk * 10) / 10,
    })
  })
  return { rows, errors }
}

export type Tier = 'high' | 'med' | 'low' | 'none'

export function needTier(d?: ZipDemo): Tier {
  if (!d) return 'none'
  if (d.med_income < 50000 || d.pct_poverty > 20) return 'high'
  if (d.med_income < 75000 || d.pct_poverty > 12) return 'med'
  return 'low'
}

export const TIER_LABEL: Record<Tier, string> = { high: '🔴 High', med: '🟡 Med', low: '🟢 Low', none: '—' }
