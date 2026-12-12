import { useCallback, useState, type ReactNode } from 'react'
import { useLoad } from './hooks/useLoad'
import { sbGet, sbPost } from './lib/api'
import { todayStr } from './lib/dates'
import CertActions from './CertActions'
import { calcNextDue, typesForSpecies, useVaccineTypes } from './lib/vaccines'
import { loadVets } from './lib/vets'
import type { Client, Pet, Vaccination, VaccineLot } from './types'

interface Props {
  pet: Pet
  client: Client
  onLogged: () => Promise<void> | void
  footer?: ReactNode
}

// What's being typed for the next vaccine. Indexes are into the option lists, '' = nothing picked.
interface Entry {
  vaxIdx: string
  durIdx: string
  lot: string
  date: string
  nextDueEdit: string | null // a due date typed by hand
  tag: string
  colors: string
  dose: string
}

export default function VaccineLog({ pet, client, onLogged, footer }: Props) {
  const [entry, setEntry] = useState<Entry>(() => ({
    vaxIdx: '',
    durIdx: '',
    lot: '',
    date: todayStr(),
    nextDueEdit: null,
    tag: '',
    colors: pet.colors_markings || '',
    dose: '',
  }))
  const change = (changes: Partial<Entry>) => setEntry((e) => ({ ...e, ...changes }))
  const { vaxIdx, durIdx, lot, date, nextDueEdit, tag, colors, dose } = entry

  const [open, setOpen] = useState(true)
  const [adminPick, setAdminPick] = useState('') // '' = the default vet
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastRabies, setLastRabies] = useState<Vaccination | null>(null)

  const lotsLoad = useLoad(
    useCallback(() => sbGet<VaccineLot[]>('vaccine_inventory?active=eq.true&order=lot_number.asc'), []),
    'Could not load lots'
  )
  const lots = lotsLoad.data ?? []
  const lotsError = lotsLoad.error

  // Active vets, primary first; the primary vet is picked by default
  const vetsLoad = useLoad(useCallback(() => loadVets().then((list) => list.filter((v) => v.active)), []))
  const vets = vetsLoad.data ?? []
  const admin = adminPick || vets[0]?.name || ''

  const types = useVaccineTypes()
  const options = typesForSpecies(types || [], pet.species || '')
  const vax = vaxIdx === '' ? null : options[+vaxIdx]
  const durations = vax ? vax.durations : []
  const dur = durIdx === '' ? null : durations[+durIdx]
  const lotChoices = vax ? lots.filter((l) => l.vaccine_type === vax.key) : []
  const selectedLot = lotChoices.find((l) => l.lot_number === lot) || null
  const expired = !!selectedLot?.exp_date && !!date && selectedLot.exp_date < date
  const mfr = (selectedLot?.manufacturer || '').toUpperCase()

  // Next due follows the date and duration, unless it was typed by hand since they last changed
  const nextDue = nextDueEdit ?? (dur && date ? calcNextDue(date, dur) : '')

  function onVaxChange(value: string) {
    const v = value === '' ? null : options[+value]
    const choices = v ? lots.filter((l) => l.vaccine_type === v.key) : []
    // A new vaccine starts its duration over; with only one lot, that lot is picked
    change({ vaxIdx: value, durIdx: '', nextDueEdit: null, lot: choices.length === 1 ? choices[0].lot_number : '' })
    setMsg(null)
  }

  const fail = (text: string) => setMsg({ type: 'error', text })

  async function submit() {
    if (!vax) return fail('Please select a vaccine.')
    if (!dur) return fail('Please select a duration.')
    if (!lot.trim()) return fail('Please select a lot number.')
    if (!date) return fail('Please enter the date given.')
    if (expired) return fail(`This lot expired on ${selectedLot?.exp_date}. Please use a different lot.`)

    setSaving(true)
    setMsg(null)
    try {
      const name = `${vax.label} ${dur.label}`
      const payload: Record<string, unknown> = {
        pet_id: pet.id,
        vaccine_name: name,
        lot_number: lot.trim(),
        manufacturer: selectedLot?.manufacturer || null,
        date_given: date,
        next_due: nextDue || null,
        administered_by: admin || null,
        exp_date: selectedLot?.exp_date || null,
      }
      if (vax.is_rabies) {
        payload.rabies_tag_number = tag.trim() || null
        payload.colors_markings = colors.trim() || pet.colors_markings || null
        payload.product_name = selectedLot?.product_name || null
        payload.manufacturer = mfr || null
        payload.usda_duration = dur.usda || null
        payload.dose_type = dose || null
      }
      const rows = await sbPost<Vaccination>('vaccinations', payload)
      if (!rows.length) throw new Error('The vaccine record was not saved')
      setLastRabies(vax.is_rabies ? rows[0] : null)

      setMsg({ type: 'success', text: `${name} logged for ${pet.name}!` })
      // Clear the vaccine fields but keep the date for the next one
      change({ vaxIdx: '', durIdx: '', nextDueEdit: null, lot: '', tag: '', dose: '' })
      await onLogged()
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <button type="button" className="section-toggle" onClick={() => setOpen(!open)}>
          <span>💉 Log a Vaccine</span>
          <span className={open ? 'toggle-icon open' : 'toggle-icon'}>▼</span>
        </button>
      </div>
      {open && (
        <div className="card-body">
          <p className="field-note panel-intro">
            Logging for: <strong>{pet.name}</strong>
          </p>
          {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
          {lotsError && <div className="msg error">Could not load lots: {lotsError}</div>}

          <div className="form-row">
            <div className="form-field">
              <label>Vaccine Name *</label>
              <select value={vaxIdx} onChange={(e) => onVaxChange(e.target.value)}>
                <option value="">{types ? '— Select —' : 'Loading…'}</option>
                {options.map((o, i) => (
                  <option key={o.label} value={i}>{o.label}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Lot / Serial # *</label>
              {lotChoices.length > 0 ? (
                <select value={lot} onChange={(e) => change({ lot: e.target.value })}>
                  <option value="">— Select a lot —</option>
                  {lotChoices.map((l) => (
                    <option key={l.id} value={l.lot_number}>{l.lot_number}</option>
                  ))}
                </select>
              ) : (
                <input value={lot} placeholder="ABC123" onChange={(e) => change({ lot: e.target.value })} />
              )}
              {vax && lotChoices.length === 0 && (
                <div className="field-note warn">No active lot on file for {vax.label}. Type it in, and ask an admin to add it to inventory.</div>
              )}
              {selectedLot?.exp_date && (
                <div className={expired ? 'field-note bad' : 'field-note ok'}>
                  {expired ? '⚠️ Expired' : '✓ Exp'} {selectedLot.exp_date}
                  {expired ? ' — cannot log this vaccine' : ''}
                </div>
              )}
            </div>
          </div>

          {vax && (
            <div className="form-field">
              <label>Duration *</label>
              <select value={durIdx} onChange={(e) => change({ durIdx: e.target.value, nextDueEdit: null })}>
                <option value="">— Select —</option>
                {durations.map((d, i) => (
                  <option key={d.label} value={i}>{d.label}</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-row">
            <div className="form-field">
              <label>Date Given *</label>
              <input type="date" value={date} onChange={(e) => change({ date: e.target.value, nextDueEdit: null })} />
            </div>
            <div className="form-field">
              <label>Next Due</label>
              <input type="date" value={nextDue} onChange={(e) => change({ nextDueEdit: e.target.value })} />
            </div>
          </div>

          <div className="form-field">
            <label>Administered By</label>
            <select value={admin} onChange={(e) => setAdminPick(e.target.value)}>
              {vets.length === 0 && <option value="">No vets set up yet (an admin can add them in Settings)</option>}
              {vets.map((v) => (
                <option key={v.id} value={v.name}>{v.name}</option>
              ))}
            </select>
          </div>

          {vax?.is_rabies && (
            <div className="rabies-box">
              <div className="rabies-title">📋 NASPHV Form 51 — Rabies Certificate Fields</div>
              <div className="form-row">
                <div className="form-field">
                  <label>Rabies Tag #</label>
                  <input value={tag} placeholder="e.g. 2025-00123" onChange={(e) => change({ tag: e.target.value })} />
                </div>
                <div className="form-field">
                  <label>Colors / Markings</label>
                  <input value={colors} placeholder="e.g. Black & white, tabby" onChange={(e) => change({ colors: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label>Vaccine Product Name</label>
                  <input value={selectedLot?.product_name || ''} readOnly />
                </div>
                <div className="form-field">
                  <label>Manufacturer (first 3 letters)</label>
                  <input value={mfr} readOnly />
                </div>
              </div>
              <p className="field-note">Product and manufacturer come from the selected lot. If either is wrong or blank, notify an admin.</p>
              {selectedLot && (!mfr || !selectedLot.product_name) && (
                <p className="field-note warn">
                  This lot has no {!mfr ? 'manufacturer' : 'product name'} on record, so it will be blank on the certificate.
                </p>
              )}
              <div className="form-row">
                <div className="form-field">
                  <label>USDA License Duration</label>
                  <input value={dur?.usda === '3yr' ? '3-Year vaccine' : dur?.usda === '1yr' ? '1-Year vaccine' : ''} readOnly />
                </div>
                <div className="form-field">
                  <label>Dose Type</label>
                  <select value={dose} onChange={(e) => change({ dose: e.target.value })}>
                    <option value="">— Select —</option>
                    <option value="initial">Initial</option>
                    <option value="booster">Booster</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="form-actions" style={{ marginTop: '0.5rem' }}>
            <button type="button" className="btn-coral" disabled={saving} onClick={submit}>
              {saving ? 'Saving…' : 'Log Vaccine'}
            </button>
          </div>
          {lastRabies && <CertActions record={lastRabies} pet={pet} client={client} />}
          {footer}
        </div>
      )}
    </div>
  )
}