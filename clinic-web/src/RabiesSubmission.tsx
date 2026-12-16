import { useState } from 'react'
import { Link } from 'react-router-dom'
import ClinicNav from './components/ClinicNav'
import { errText, sbGetAll } from './lib/api'
import { getRole } from './lib/auth'
import { todayStr } from './lib/dates'
import { buildStateLine, STATE_COLUMNS, toStateFile, type ExportRow, type StateLine } from './lib/rabiesExport'
import { useSettings } from './lib/settings'
import './Intake.css'

// Only the client columns the file needs (not the large waiver signature)
const CLIENT_COLS = 'id,name,phone,street,address,city,zip'

const firstOfMonth = () => todayStr().slice(0, 8) + '01'

// Columns shown in the review table (the downloaded file has all 22)
const SHOWN = ['Vacc Date', 'Tag Number', 'Owner Last Name', 'Owner First Name', 'Animal Name', 'Species', 'Sex', 'Breed Code 1', 'Color Code', 'Size', 'Producer', 'Serial #'] as const
const shownIdx = SHOWN.map((c) => STATE_COLUMNS.indexOf(c))

export default function RabiesSubmission() {
  const { settings } = useSettings()
  const isAdmin = getRole() === 'admin'
  const [from, setFrom] = useState(firstOfMonth())
  const [to, setTo] = useState(todayStr())
  const [lines, setLines] = useState<StateLine[] | null>(null)
  const [loaded, setLoaded] = useState({ from: '', to: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [onlyIssues, setOnlyIssues] = useState(false)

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
  const shown = onlyIssues ? withIssues : lines || []

  return (
    <div className="intake">
      <ClinicNav active="certs" />
      <div className="records-main">
        <div className="records-head">
          <div>
            <div className="page-title">🏛️ State Rabies File</div>
            <div className="bc-sub">
              Every rabies vaccine in a date range, as the tab-separated .txt file Animal Control asks for (no header row,
              ACE breed and color codes). <Link to="/tools/certificates">← Certificate Management</Link>
            </div>
          </div>
        </div>

        {!account && (
          <div className="warning-bar">
            No Provider Account # is set, so that column will be empty.{' '}
            {isAdmin ? <Link to="/tools/settings">Add it in Settings → Organization.</Link> : 'Ask an admin to add it in Settings.'}
          </div>
        )}

        <div className="card">
          <div className="card-header"><span>Vaccination dates</span></div>
          <div className="card-body">
            <div className="bc-row">
              <div>
                <label>From</label>
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <label>To</label>
                <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <button type="button" className="btn-primary" disabled={loading} onClick={load}>
                {loading ? 'Loading…' : 'Load Vaccines'}
              </button>
            </div>
            {error && <div className="warning-bar" style={{ marginTop: '1rem' }}>{error}</div>}
            {lines && lines.length === 0 && (
              <div className="empty-state">No rabies vaccines between {loaded.from} and {loaded.to}.</div>
            )}
          </div>
        </div>

        {lines && lines.length > 0 && (
          <div className="card">
            <div className="card-header">
              <span>
                {lines.length} rabies vaccine{lines.length === 1 ? '' : 's'} · {lines.length - withIssues.length} ready
                {withIssues.length > 0 && ` · ${withIssues.length} to check`}
              </span>
              <button type="button" className="btn-primary btn-small" onClick={download}>⬇ Download .txt file</button>
            </div>
            <div className="card-body">
              {withIssues.length > 0 && (
                <div className="rs-note">
                  Vaccines marked ⚠️ are missing something. They are still in the file; fix them first (on the pet’s page)
                  and load again, or send them as they are.{' '}
                  <label className="rs-toggle">
                    <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Show only these
                  </label>
                </div>
              )}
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
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
