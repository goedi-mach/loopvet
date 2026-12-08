import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { request, sbDelete } from './lib/api'
import { downloadCsv } from './lib/csv'
import { ZIP_CSV_COLUMNS, loadZipDemo, parseZipCsv, type ZipDemo } from './lib/zipDemo'

interface Msg {
  type: 'error' | 'success'
  text: string
}

const muted = { color: 'var(--text-muted)' }
const errText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong')

// Settings → Reports: the ZIP code figures shown under "Show demographics" on Reports
export default function ZipDataSettings() {
  const [current, setCurrent] = useState<ZipDemo[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [pending, setPending] = useState<{ name: string; rows: ZipDemo[]; errors: string[] } | null>(null)
  const [msg, setMsg] = useState<Msg | null>(null)
  const [saving, setSaving] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setCurrent(Object.values(await loadZipDemo()))
      setLoadError('')
    } catch (err) {
      setLoadError(errText(err))
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  function download() {
    const rows = (current || []).map((r) => ZIP_CSV_COLUMNS.map((c) => r[c]))
    downloadCsv('loopvet-zip-data.csv', [[...ZIP_CSV_COLUMNS], ...rows])
  }

  async function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // so picking the same file again still works
    if (!file) return
    setMsg(null)
    const { rows, errors } = parseZipCsv(await file.text())
    setPending({ name: file.name, rows, errors })
  }

  // Add or update every uploaded ZIP code first, then remove the ones that
  // weren't in the file, so a failure halfway never leaves the table empty
  async function replaceAll() {
    if (!pending) return
    setSaving(true)
    setMsg(null)
    try {
      const now = new Date().toISOString()
      for (let i = 0; i < pending.rows.length; i += 500) {
        await request('/rest/v1/zip_demographics?on_conflict=zip', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(pending.rows.slice(i, i + 500).map((r) => ({ ...r, updated_at: now }))),
        })
      }
      const keep = new Set(pending.rows.map((r) => r.zip))
      const remove = (current || []).map((r) => r.zip).filter((z) => !keep.has(z))
      for (let i = 0; i < remove.length; i += 200) {
        await sbDelete(`zip_demographics?zip=in.(${remove.slice(i, i + 200).join(',')})`)
      }
      setMsg({ type: 'success', text: `Saved ${pending.rows.length} ZIP code${pending.rows.length !== 1 ? 's' : ''}.` })
      setPending(null)
      await refresh()
    } catch (err) {
      setMsg({ type: 'error', text: errText(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="sh-section">ZIP Code Data</div>
      {msg && <div className={msg.type === 'error' ? 'warning-bar' : 'sh-success'}>{msg.text}</div>}
      <div className="card">
        <div className="card-body">
          <p style={{ ...muted, fontSize: '0.85rem', marginBottom: '0.75rem' }}>
            Income and population figures for the ZIP codes you serve. Reports shows them next to your client counts
            under “Show demographics”, with a need level (🔴 High = median income under $50k or poverty over 20%,
            🟡 Med = under $75k or over 12%). A good source is the US Census Bureau&apos;s American Community Survey
            (5-year estimates).
          </p>
          <p style={{ ...muted, fontSize: '0.85rem', marginBottom: '0.75rem' }}>
            Upload a CSV with these columns, in this order: <code>zip</code>, <code>med_income</code> (dollars),{' '}
            <code>pct_poverty</code>, <code>pct_hispanic</code>, <code>pct_black</code> (percentages, 0–100). The
            easiest start is to download the current data, edit it in a spreadsheet and upload it again. The upload
            replaces all ZIP data.
          </p>

          {loadError && <div className="warning-bar">Error: {loadError}</div>}
          {!current && !loadError && <div className="state-msg">Loading ZIP data…</div>}
          {current && (
            <p style={{ fontSize: '0.9rem' }}>
              <strong>{current.length}</strong> ZIP code{current.length !== 1 ? 's' : ''} on file.
            </p>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn-outline" onClick={download} disabled={!current}>
              {current && current.length ? 'Download current data (CSV)' : 'Download empty template (CSV)'}
            </button>
            <label className="btn-outline" style={{ cursor: 'pointer' }}>
              Upload CSV…
              <input type="file" accept=".csv,text/csv" onChange={pickFile} style={{ display: 'none' }} />
            </label>
          </div>

          {pending && (
            <div style={{ marginTop: '1rem' }}>
              <p style={{ fontSize: '0.9rem' }}>
                <strong>{pending.name}</strong>: {pending.rows.length} ZIP code{pending.rows.length !== 1 ? 's' : ''} ready
                {pending.errors.length > 0 && `, ${pending.errors.length} line${pending.errors.length !== 1 ? 's' : ''} skipped`}.
              </p>
              {pending.errors.length > 0 && (
                <ul className="warning-bar" style={{ margin: '0.5rem 0', paddingLeft: '1.5rem' }}>
                  {pending.errors.slice(0, 10).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                  {pending.errors.length > 10 && <li>…and {pending.errors.length - 10} more</li>}
                </ul>
              )}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn-primary" onClick={replaceAll} disabled={saving || pending.rows.length === 0}>
                  {saving ? 'Saving…' : `Replace ZIP data with these ${pending.rows.length}`}
                </button>
                <button type="button" className="btn-outline" onClick={() => setPending(null)} disabled={saving}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
