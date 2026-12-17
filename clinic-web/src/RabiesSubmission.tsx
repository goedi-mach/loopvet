import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AceSuggestions from './components/AceSuggestions'
import { aceBreedName, aceColorName, breedListId, breedsFor, COLOR_LIST_ID, findAceCode, useAceLists, type AceLists } from './lib/ace'
import { errText, sbGetAll, sbPatch, sbPost } from './lib/api'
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
  const [rows, setRows] = useState<ExportRow[] | null>(null)
  const [fixing, setFixing] = useState<string | null>(null) // vaccination id whose editor is open
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkMsg, setBulkMsg] = useState('')
  const aceLists = useAceLists()
  const [loaded, setLoaded] = useState({ from: '', to: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [onlyIssues, setOnlyIssues] = useState(true)

  const account = settings.rabies_provider_account
  const lines: StateLine[] | null = useMemo(() => (rows ? rows.map((r) => buildStateLine(r, account)) : null), [rows, account])

  async function load() {
    if (!from || !to) return setError('Pick both dates.')
    if (from > to) return setError('The start date is after the end date.')
    setLoading(true)
    setError('')
    setRows(null)
    setFixing(null)
    setBulkMsg('')
    try {
      const data = await sbGetAll<ExportRow>(
        `vaccinations?select=*,pets(*,clients(${CLIENT_COLS}))&vaccine_name=ilike.Rabies*` +
          `&date_given=gte.${from}&date_given=lte.${to}&order=date_given.asc,id.asc`
      )
      setRows(data)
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

  // After a fix is saved: update every loaded vaccine of that pet (and the vaccine itself)
  function applyFix(vaccId: string, petId: string, pet: Partial<NonNullable<ExportRow['pets']>>, vacc: Partial<ExportRow>) {
    setRows((rs) =>
      rs
        ? rs.map((r) => {
            let next = r
            if (r.id === vaccId) next = { ...next, ...vacc }
            if (r.pets && r.pets.id === petId) next = { ...next, pets: { ...r.pets, ...pet } }
            return next
          })
        : rs
    )
  }

  // Pets whose only ACE problem is that nobody confirmed the guess yet
  const guessOnly = useMemo(() => {
    const seen = new Map<string, NonNullable<ExportRow['pets']>>()
    for (const r of rows || []) {
      const p = r.pets
      if (p && !p.ace_confirmed && p.ace_breed_code && p.ace_color_code) seen.set(p.id, p)
    }
    return [...seen.values()]
  }, [rows])

  async function confirmAllGuesses() {
    if (!guessOnly.length) return
    if (!confirm(`Confirm the guessed ACE breed and color for ${guessOnly.length} pet${guessOnly.length === 1 ? '' : 's'}? Look the list over first: the app will also remember these spellings.`)) return
    setBulkBusy(true)
    setBulkMsg('')
    let done = 0
    try {
      for (const p of guessOnly) {
        await sbPost('rpc/ace_confirm', { p_pet: p.id, p_breed: p.ace_breed_code, p_color: p.ace_color_code })
        applyFix('', p.id, { ace_confirmed: true }, {})
        done++
      }
      setBulkMsg(`Confirmed ${done} pet${done === 1 ? '' : 's'}.`)
    } catch (err) {
      setBulkMsg(`Confirmed ${done}, then stopped: ${errText(err, 'could not save')}`)
    } finally {
      setBulkBusy(false)
    }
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
            {guessOnly.length > 0 && (
              <button type="button" className="btn-outline cm-load" disabled={bulkBusy} onClick={confirmAllGuesses}>
                {bulkBusy ? 'Confirming…' : `Confirm all ${guessOnly.length} guessed`}
              </button>
            )}
            {withIssues.length > 0 && (
              <label className="rs-toggle">
                <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /> Show only the{' '}
                {withIssues.length} to check
              </label>
            )}
          </div>
          {bulkMsg && <div className="cm-bulk-msg">{bulkMsg}</div>}
          <AceSuggestions lists={aceLists} />
          <div className="table-wrap">
            <table className="vax-table rs-table">
              <thead>
                <tr>
                  <th></th>
                  {SHOWN.map((c) => <th key={c}>{c}</th>)}
                  <th>To check</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((l) => {
                  const row = rows?.find((r) => r.id === l.id)
                  const canFix = !!row?.pets
                  return (
                    <Fragment key={l.id}>
                      <tr className={l.issues.length ? 'rs-issue' : undefined}>
                        <td>{l.issues.length ? '⚠️' : '✓'}</td>
                        {shownIdx.map((i) => <td key={i}>{l.values[i] || '—'}</td>)}
                        <td className="rs-issues">{l.issues.join(' · ')}</td>
                        <td>
                          {canFix && (
                            <button type="button" className="pill-btn" onClick={() => setFixing(fixing === l.id ? null : l.id)}>
                              {fixing === l.id ? 'Close' : l.issues.length ? 'Fix' : 'Edit'}
                            </button>
                          )}
                        </td>
                      </tr>
                      {fixing === l.id && row && aceLists && (
                        <tr className="rs-fix-row">
                          <td colSpan={SHOWN.length + 3}>
                            <FixEditor
                              row={row}
                              lists={aceLists}
                              onSaved={(pet, vacc) => {
                                applyFix(row.id, row.pets!.id, pet, vacc)
                                setFixing(null)
                              }}
                              onCancel={() => setFixing(null)}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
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

// Inline fix for one vaccine in the review table: the pet's ACE breed and color (confirmed, and
// remembered for next time, the same as at check-in) and the rabies tag number if it's missing.
function FixEditor({
  row,
  lists,
  onSaved,
  onCancel,
}: {
  row: ExportRow
  lists: AceLists
  onSaved: (pet: Partial<NonNullable<ExportRow['pets']>>, vacc: Partial<ExportRow>) => void
  onCancel: () => void
}) {
  const pet = row.pets!
  const [breed, setBreed] = useState(aceBreedName(lists, pet.ace_breed_code) || '')
  const [color, setColor] = useState(aceColorName(lists, pet.ace_color_code) || '')
  const hadTag = !!(row.rabies_tag_number || row.serial_number)
  const [tag, setTag] = useState(row.rabies_tag_number || '')
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)

  async function save() {
    const b = findAceCode(breedsFor(lists, pet.species), breed)
    const c = findAceCode(lists.colors, color)
    if (!b) return setMsg('Pick a breed from the ACE list (UNKNOWN if you really don’t know).')
    if (!c) return setMsg('Pick a color from the ACE list (UNKNOWN COLOR if you really don’t know).')
    setSaving(true)
    setMsg('')
    try {
      const vacc: Partial<ExportRow> = {}
      const newTag = tag.trim()
      if (newTag && newTag !== (row.rabies_tag_number || '')) {
        const saved = await sbPatch(`vaccinations?id=eq.${row.id}`, { rabies_tag_number: newTag })
        if (!saved.length) throw new Error('The tag number was not saved')
        vacc.rabies_tag_number = newTag
      }
      await sbPost('rpc/ace_confirm', { p_pet: pet.id, p_breed: b, p_color: c })
      onSaved({ ace_breed_code: b, ace_color_code: c, ace_confirmed: true }, vacc)
    } catch (err) {
      setMsg(errText(err, 'Could not save'))
      setSaving(false)
    }
  }

  return (
    <div className="rs-fix">
      <div className="rs-fix-title">
        {pet.name} <span className="bc-sub">({pet.species || 'unknown species'})</span>
      </div>
      <div className="rs-fix-grid">
        <label className="ace-field">
          <span className="ace-owner">Owner said: <strong>{pet.breed || '—'}</strong></span>
          <input list={breedListId(pet.species)} value={breed} placeholder="Search ACE breeds…" aria-label="ACE breed" onChange={(e) => setBreed(e.target.value)} />
        </label>
        <label className="ace-field">
          <span className="ace-owner">Owner said: <strong>{pet.colors_markings || '—'}</strong></span>
          <input list={COLOR_LIST_ID} value={color} placeholder="Search ACE colors…" aria-label="ACE color" onChange={(e) => setColor(e.target.value)} />
        </label>
        <label className="ace-field">
          <span className="ace-owner">Rabies tag number{hadTag ? '' : ' (missing)'}</span>
          <input value={tag} placeholder={row.serial_number || 'e.g. 61-282628'} aria-label="Rabies tag number" onChange={(e) => setTag(e.target.value)} />
        </label>
      </div>
      {msg && <div className="msg error">{msg}</div>}
      <div className="form-actions">
        <button type="button" className="btn-primary btn-small" disabled={saving} onClick={save}>
          {saving ? 'Saving…' : 'Save & confirm'}
        </button>
        <button type="button" className="btn-link" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
