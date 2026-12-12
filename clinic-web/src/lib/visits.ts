import { sbGet } from './api'
import { saveCertFile } from './rabiesCert'
import { buildWaiverPdf } from './waiverPdf'
import type { WaiverSnapshot } from './waiver'
import type { Client } from '../types'

export interface Visit {
  id: string
  event_date: string | null
  waiver_signed_at: string | null
  signed: boolean
}

// Quote a value for use inside a PostgREST "or" filter
const q = (v: string) => `"${v.replace(/"/g, '')}"`

// Every clinic visit for this person. Each registration is its own clients row, matched by
// email or phone, plus this row itself, so someone with no contact info still has one visit.
export async function loadVisits(client: Client): Promise<Visit[]> {
  const conds = [`id.eq.${q(client.id)}`]
  if (client.email) conds.push(`email.eq.${q(client.email)}`)
  if (client.phone) conds.push(`phone.eq.${q(client.phone)}`)
  // The signature image itself is NOT loaded here (it is large); only whether one exists
  const rows = await sbGet<Array<{ id: string; event_date: string | null; waiver_signed_at: string | null }>>(
    `clients?or=(${conds.join(',')})&order=event_date.desc.nullslast&select=id,event_date,waiver_signed_at`
  )
  return rows.map((r) => ({ ...r, signed: !!r.waiver_signed_at }))
}

// Builds and downloads the signed waiver PDF for one visit
export async function downloadWaiver(visitId: string, client: Client) {
  const rows = await sbGet<
    Array<{ event_date: string | null; waiver_signature: string | null; waiver_signed_at: string | null; waiver_text: WaiverSnapshot | null }>
  >(`clients?id=eq.${visitId}&select=event_date,waiver_signature,waiver_signed_at,waiver_text`)
  const row = rows[0]
  if (!row?.waiver_signature) throw new Error('No signature is saved for this visit')
  const bytes = await buildWaiverPdf({ ...row, waiver_signature: row.waiver_signature }, client)
  const name = (client.name || 'client').replace(/\s+/g, '_').replace(/[^\w-]/g, '')
  saveCertFile(bytes, `Waiver_${name}_${row.event_date || 'unknown'}.pdf`)
}