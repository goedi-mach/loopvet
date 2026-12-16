import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errText, sbGetAll } from './lib/api'
import { getRole } from './lib/auth'
import { fmtShort, todayStr } from './lib/dates'
import { buildStateLine, STATE_COLUMNS, toStateFile, type ExportRow, type StateLine } from './lib/rabiesExport'
import { useSettings } from './lib/settings'

// Certificate Management, right side: rabies vaccines in a date range, as the tab-separated
// .txt file Animal Control asks for. The review table shows below both panels, full width.

// Only the client columns the file needs (not the large waiver signature)
const CLIENT_COLS = 'id,name,phone,street,address,city,zip'

const firstOfMonth = () => todayStr().slice(0, 8) + '01'

// Columns shown in the review table (the downloaded file has all 22)
const SHOWN = ['Vacc Date', 'Tag Number', 'Owner Last Name', 'Owner First Name', 'Animal Name', 'Species', 'Sex', 'Breed Code 1', 'Color Code', 'Size', 'Producer', 'Serial #'] as const
const shownIdx = SHOWN.map((c) => STATE_COLUMNS.indexOf(c))

export default function StateFilePanel() {
  const { settings } = useSettings()
  const isAdmin = getRole() === 'admin'
  const [from, setFrom] = useState(firstOfMonth())
  const [to, setTo] = useState(todayStr())
  const [lines, setLines] = useState<StateLine[] | null>(null)
  const [loaded, setLoaded] = useState({ from: '', to: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [onlyIssues, setOnlyIssues] = useState(true)

  const account = settings.rabies_provider_account

  async function load() {
    if (!from || !to) return setError('Pick both dates.')
    if (from > to) return setError('The start date is after the end date.')
    setLoading(true)
    setError('')
    setLines(null)
    try {
      const rows = await sbGetAll<ExportRow>(
        `vaccinations?select=*,pets(*,clients(${CLIENT_COLS}))&vaccine_name=ilike.Rabies*` +
          `&date_given=gte.${from}&date_given=lte.${to}&order=date_given.asc,id.asc`
      )
      setLines(rows.map((r) => buildStateLine(r, account)))
      setLoaded({ from, to })
    } catch (err) {
      setError(errText(err, 'Could not load the vaccines'))
    } finally {
      setLoading(false)
    }
  }

  function download() {
    if (!lines?.length) return
    const blob = new Blob([toStateFile(lines)], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rabies_${loaded.from}_to_${loaded.to}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const withIssues = lines?.filter((l) => l.issues.length) || []
  const shown = onlyIssues && withIssues.length ? withIssues : lines || []

  return (
    <>
      <section className="card cm-card">
        <div className="card-header">
          <span>State rabies file</span>
          <span className="cm-badge">TXT</span>
        </div>
        <div className="card-body cm-body">
          <p className="cm-desc">
            Rabies vaccines in a date range, in Animal Control’s format (tab-separated, ACE codes).{' '}
            {account ? (
              <>Provider account # {account}.</>
            ) : isAdmin ? (
              <>No provider account # yet: <Link to="/tools/settings">add it in Settings</Link>.</>
            ) : (
              <>No provider account # yet: ask an admin to add it in Settings.</>
            )}
          </p>
          <div className="bc-row">
            <div>
              <label htmlFor="cm-from">From</label>
              <input id="cm-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <label htmlFor="cm-to">To</label>
              <input id="cm-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <button type="button" className="btn-outline cm-load" disabled={loading} onClick={load}>
              {loading ? 'Loading…' : 'Load'}
            </button>
          </div>
          {error && <div className="warning-bar">{error}</div>}
          {lines && lines.length === 0 && (
            <div className="empty-state">No rabies vaccines from {fmtShort(loaded.from)} to {fmtShort(loaded.to)}.</div>
          )}

          {lines && lines.length > 0 && (
            <div className="cm-result">
              <div>
                <strong>
                  {lines.length} vaccine{lines.length === 1 ? '' : 's'} · {lines.length - withIssues.length} ready
                </strong>
                {withIssues.length > 0 && <div className="cm-warn">{withIssues.length} to check — see below</div>}
              </div>
              <button type="button" className="btn-primary" onClick={download}>Download .txt</button>
            </div>
          )}
        </div>
      </section>

      {lines && lines.length > 0 && (
        <section className="card cm-wide">
          <div className="card-header">
            <span>State file review · {fmtShort(loaded.from)} – {fmtShort(loaded.to)}</span>
            {withIssues.length > 0 && (
              <label className="rs-toggle">
                <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Show only the{' '}
                {withIssues.length} to check
              </label>
            )}
          </div>
          <div className="table-wrap">
            <table className="vax-table rs-table">
              <thead>
                <tr>
                  <th></th>
                  {SHOWN.map((c) => <th key={c}>{c}</th>)}
                  <th>To check</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((l) => (
                  <tr key={l.id} className={l.issues.length ? 'rs-issue' : undefined}>
                    <td>{l.issues.length ? '⚠️' : '✓'}</td>
                    {shownIdx.map((i) => <td key={i}>{l.values[i] || '—'}</td>)}
                    <td className="rs-issues">{l.issues.join(' · ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rs-note cm-foot">
            Vaccines to check are still in the file. Fix them on the pet’s page and press Load again, or download as is.
          </p>
        </section>
      )}
    </>
  )
}
