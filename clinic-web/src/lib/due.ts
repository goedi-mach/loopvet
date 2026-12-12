import type { Vaccination, VaccineDeferral } from '../types'

export const DUE_GRACE_DAYS = 30

export interface DueRow {
  base: string
  tag: 'due-never' | 'due-now' | 'due-ok'
  label: string
}

// Parse YYYY-MM-DD as a plain calendar date (no time-of-day, so no off-by-one)
function dayNumber(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000)
}

function todayNumber() {
  const t = new Date()
  return Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 86400000)
}

function fmt(iso: string | null) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

// What's due for one pet. `records` must be newest first (order=date_given.desc).
export function computeDue(
  required: string[],
  records: Pick<Vaccination, 'vaccine_name' | 'date_given' | 'next_due'>[],
  deferrals: Pick<VaccineDeferral, 'vaccine' | 'deferred_on'>[]
): DueRow[] {
  const today = todayNumber()
  return required.map((base) => {
    const flag = deferrals.find((d) => d.vaccine === base)
    if (flag) return { base, tag: 'due-now', label: `⏭ Vet asked to give this visit (flagged ${fmt(flag.deferred_on)})` }
    const latest = records.find((r) => (r.vaccine_name || '').startsWith(base))
    if (!latest) return { base, tag: 'due-never', label: 'Never given — needs initial dose' }
    if (!latest.next_due) {
      return { base, tag: 'due-now', label: `Last given ${fmt(latest.date_given)} — no next-due date on record` }
    }
    const daysUntil = dayNumber(latest.next_due) - today
    if (daysUntil <= DUE_GRACE_DAYS) {
      return {
        base,
        tag: 'due-now',
        label: daysUntil < 0 ? `Overdue since ${fmt(latest.next_due)}` : `Due now (due ${fmt(latest.next_due)})`,
      }
    }
    return { base, tag: 'due-ok', label: `Not due until ${fmt(latest.next_due)}` }
  })
}

// How many vaccines need attention (anything not "not due until…")
export const needsAttention = (rows: DueRow[]) => rows.filter((r) => r.tag !== 'due-ok').length