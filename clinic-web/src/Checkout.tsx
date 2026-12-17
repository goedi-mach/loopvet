import { useEffect, useState } from 'react'
import { sbGet } from './lib/api'
import { fmtShort, todayStr } from './lib/dates'
import { buildRabiesCert } from './lib/rabiesCert'
import type { Client, Pet, Vaccination } from './types'

interface Props {
  pet: Pet
  client: Client
  onSeen: () => Promise<void> | void
}

// Checkout: prints the pet's vaccine history, adds the rabies certificate when rabies was
// given at today's clinic, and marks the client as seen (Discharged).
export default function Checkout({ pet, client, onSeen }: Props) {
  const [open, setOpen] = useState(false)
  const [lang, setLang] = useState<'en' | 'es'>(client.preferred_language?.toLowerCase().startsWith('es') ? 'es' : 'en')
  const [loaded, setLoaded] = useState(false)
  const [clinicToday, setClinicToday] = useState(false)
  const [lastRabies, setLastRabies] = useState<Vaccination | null>(null)
  const [printHistory, setPrintHistory] = useState(true)
  const [printCert, setPrintCert] = useState(true)
  const [markSeen, setMarkSeen] = useState(true)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null)

  useEffect(() => {
    if (!open) return
    setLoaded(false)
    setMsg(null)
    Promise.all([
      sbGet<{ id: string }[]>(`events?event_date=eq.${todayStr()}&select=id&limit=1`),
      sbGet<Vaccination[]>(`vaccinations?pet_id=eq.${pet.id}&vaccine_name=ilike.rabies*&order=date_given.desc&limit=1`),
    ])
      .then(([events, rabies]) => {
        setClinicToday(events.length > 0)
        setLastRabies(rabies[0] ?? null)
      })
      .catch((err) => setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Could not load the record' }))
      .finally(() => setLoaded(true))
  }, [open, pet.id])

  // Certificate only for rabies given at today's clinic
  const certAllowed = clinicToday && lastRabies?.date_given === todayStr()
  const certOn = certAllowed && printCert
  const count = (printHistory ? 1 : 0) + (certOn ? 1 : 0)

  let noCertReason = ''
  if (loaded && !certAllowed) {
    if (!lastRabies) noCertReason = `${pet.name} has no rabies vaccine on record.`
    else if (!clinicToday) noCertReason = 'There is no clinic today, so no rabies certificate is added.'
    else noCertReason = `${pet.name}'s last rabies (${fmtShort(lastRabies.date_given)}) was not given at today's clinic. We can only certify rabies given here.`
  }

  async function checkout() {
    setMsg(null)
    // Open the tabs inside the click so pop-up blockers allow them. The record opens last,
    // so it's in front and its print dialog shows first; the certificate waits in its own tab.
    const certWin = certOn ? window.open('', '_blank') : null
    const recordWin = printHistory ? window.open(`/client/${client.id}/print/${pet.id}?lang=${lang}`, '_blank') : null
    if ((certOn && !certWin) || (printHistory && !recordWin)) {
      certWin?.close()
      recordWin?.close()
      setMsg({ type: 'error', text: 'Your browser blocked the print tabs. Allow pop-ups for this site and try again.' })
      return
    }
    setBusy(true)
    try {
      let warning = ''
      if (certOn && certWin && lastRabies) {
        const { bytes, problems } = await buildRabiesCert(lastRabies, pet, client)
        certWin.location.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
        if (problems.length) warning = `Check the certificate: ${problems.join('; ')}`
      }
      if (markSeen) await onSeen()
      if (warning) setMsg({ type: 'error', text: warning })
      else setOpen(false)
    } catch (err) {
      certWin?.close()
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Checkout failed' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="btn-primary checkout-btn" onClick={() => setOpen(true)}>
        🖨 Checkout
      </button>
      {open && (
        <div className="modal-overlay" onClick={() => !busy && setOpen(false)}>
          <div className="modal-box" role="dialog" aria-labelledby="checkout-title" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-title" id="checkout-title">Check out {pet.name}</div>
            <p className="field-note" style={{ marginTop: 0 }}>{client.name}</p>
            {!loaded && <div className="empty-state">Loading…</div>}
            {loaded && (
              <>
                <label className="radio-row">
                  <input type="checkbox" checked={printHistory} onChange={(e) => setPrintHistory(e.target.checked)} />
                  Vaccine history
                  <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'es')} style={{ marginLeft: 'auto' }} aria-label="Record language">
                    <option value="en">English</option>
                    <option value="es">Español</option>
                  </select>
                </label>
                {certAllowed ? (
                  <label className="radio-row">
                    <input type="checkbox" checked={printCert} onChange={(e) => setPrintCert(e.target.checked)} />
                    Rabies certificate
                    <span className="muted small">
                      {lastRabies?.rabies_tag_number ? `tag #${lastRabies.rabies_tag_number} · ` : ''}given today
                    </span>
                  </label>
                ) : (
                  <div className="msg" style={{ background: 'var(--amber-light)', color: '#92400e', marginBottom: '0.5rem' }}>
                    <strong>No rabies certificate.</strong> {noCertReason}
                  </div>
                )}
                <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '0.75rem 0' }} />
                <label className="radio-row">
                  <input type="checkbox" checked={markSeen} onChange={(e) => setMarkSeen(e.target.checked)} />
                  Mark {client.name} as seen
                </label>
              </>
            )}
            {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
            <div className="form-actions" style={{ marginTop: '1rem' }}>
              <button type="button" className="btn-primary" disabled={!loaded || busy || (!count && !markSeen)} onClick={checkout}>
                {busy ? '⏳ Working…' : count ? `Print ${count} document${count > 1 ? 's' : ''}` : 'Mark as seen'}
              </button>
              <button type="button" className="btn-link" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
