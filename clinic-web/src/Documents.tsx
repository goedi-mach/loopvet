import { useEffect, useState } from 'react'
import { request, sbDelete, sbGet, sbPost } from './lib/api'
import { getUserId } from './lib/auth'
import type { Attachment } from './types'
import { todayStr } from './lib/dates'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const MAX_MB = 10

interface Props {
  clientId: string
  petId?: string
  title?: string
}

export default function Documents({ clientId, petId, title }: Props) {
  const [docs, setDocs] = useState<Attachment[] | null>(null)
  const [open, setOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  // The client's pets: for naming (PETNAME-DATE) and for the "which pet is this for?" picker
  const [pets, setPets] = useState<{ id: string; name: string }[]>([])
  const [pending, setPending] = useState<File | null>(null)
  const [chosen, setChosen] = useState<string[]>([])

  useEffect(() => {
    if (!petId) return
    sbGet<{ id: string; name: string }[]>(`pets?client_id=eq.${clientId}&archived=is.false&select=id,name&order=name`)
      .then(setPets)
      .catch(() => {})
  }, [clientId, petId])

  useEffect(() => {
    const filter = petId ? `pet_id=eq.${petId}` : `client_id=eq.${clientId}&pet_id=is.null`
    sbGet<Attachment[]>(`attachments?${filter}&order=uploaded_at.desc`)
      .then(setDocs)
      .catch((err) => {
        setDocs([])
        setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Could not load documents' })
      })
  }, [clientId, petId])

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (file.size > MAX_MB * 1024 * 1024) {
      setMsg({ type: 'error', text: `That file is over ${MAX_MB} MB.` })
      return
    }
    // A pet with siblings: ask which pets the sheet is for (this pet is ticked already)
    if (petId && pets.length > 1) {
      setPending(file)
      setChosen([petId])
      return
    }
    upload(file, petId ? [petId] : [])
  }

  async function upload(file: File, petIds: string[]) {
    setPending(null)
    setUploading(true)
    setMsg(null)
    // Pet sheets are named PETNAME-YYYY-MM-DD ("Otto & Kitty-…" when one sheet covers several pets),
    // plus -2, -3… if that name is already used for one of those pets
    const dot = file.name.lastIndexOf('.')
    const ext = dot > 0 ? file.name.slice(dot).toLowerCase() : ''
    let displayName = file.name
    const names = petIds.map((id) => pets.find((p) => p.id === id)?.name).filter(Boolean)
    try {
      if (petIds.length && names.length === petIds.length) {
        const base = `${names.join(' & ')}-${todayStr()}`
        const existing = await sbGet<{ display_name: string }[]>(
          `attachments?pet_id=in.(${petIds.join(',')})&select=display_name`,
        ).catch(() => docs || [])
        const taken = new Set(existing.map((d) => d.display_name))
        displayName = `${base}${ext}`
        for (let n = 2; taken.has(displayName); n++) displayName = `${base}-${n}${ext}`
      }
      const safeName = displayName.replace(/[^a-zA-Z0-9.\-_]/g, '_')
      const folder = petIds.length ? `pets/${petIds[0]}` : `clients/${clientId}`
      const path = `${folder}/${Date.now()}_${safeName}`
      await request(`/storage/v1/object/attachments/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
      })
      try {
        // One record per pet, all pointing at the same file
        const record = (pid: string | null) => ({
          client_id: clientId,
          pet_id: pid,
          storage_path: `attachments/${path}`,
          display_name: displayName,
          uploaded_by: getUserId(),
        })
        const rows = await sbPost<Attachment>('attachments', petIds.length ? petIds.map(record) : [record(null)])
        if (rows.length !== Math.max(petIds.length, 1)) throw new Error('The document record was not saved')
        const mine = rows.find((r) => r.pet_id === (petId ?? null))
        if (mine) setDocs((prev) => [mine, ...(prev || [])])
      } catch (err) {
        // Don't leave an orphaned file behind
        await request(`/storage/v1/object/attachments/${path}`, { method: 'DELETE' }).catch(() => {})
        throw err
      }
      const others = names.length > 1 ? ` for ${names.join(' & ')}` : ''
      setMsg({ type: 'success', text: `Uploaded${others}.` })
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Upload failed' })
    } finally {
      setUploading(false)
    }
  }

  async function openDoc(d: Attachment) {
    const win = window.open('', '_blank') // open now so pop-up blockers allow it
    try {
      const res = await request(`/storage/v1/object/sign/${d.storage_path}`, {
        method: 'POST',
        body: JSON.stringify({ expiresIn: 300 }),
      })
      const { signedURL } = await res.json()
      if (!win) throw new Error('Your browser blocked the new tab. Allow pop-ups and try again.')
      win.location.href = `${SUPABASE_URL}/storage/v1${signedURL}`
    } catch (err) {
      win?.close()
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Could not open the file' })
    }
  }

  async function remove(d: Attachment) {
    if (!confirm(`Delete "${d.display_name}"? This cannot be undone.`)) return
    try {
      const rows = await sbDelete(`attachments?id=eq.${d.id}`)
      if (!rows.length) throw new Error('Delete was not allowed for your account')
      // Record is gone; remove the file only if no other pet still uses it
      // (one sheet can list several pets, each with its own record)
      const others = await sbGet<{ id: string }[]>(
        `attachments?storage_path=eq.${encodeURIComponent(d.storage_path)}&select=id&limit=1`,
      ).catch(() => [{ id: 'unknown' }])
      if (!others.length) {
        await request(`/storage/v1/object/${d.storage_path}`, { method: 'DELETE' }).catch(() => {})
      }
      setDocs((prev) => (prev || []).filter((x) => x.id !== d.id))
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed' })
    }
  }

  function toggle(id: string) {
    setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div className="card">
      {pending && (
        <div className="modal-overlay" onClick={() => setPending(null)}>
          <div className="modal-box" role="dialog" aria-labelledby="doc-pets-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title" id="doc-pets-title">Which pet is this sheet for?</div>
            <p className="field-note" style={{ marginTop: 0 }}>
              📄 {pending.name}<br />Tick more than one if the sheet lists several pets.
            </p>
            {pets.map((p) => (
              <label key={p.id} className="radio-row">
                <input type="checkbox" checked={chosen.includes(p.id)} onChange={() => toggle(p.id)} /> {p.name}
              </label>
            ))}
            <div className="form-actions" style={{ marginTop: '1rem' }}>
              <button type="button" className="btn-primary" disabled={!chosen.length} onClick={() => upload(pending, chosen)}>
                {chosen.length > 1 ? `Upload for ${chosen.length} pets` : 'Upload'}
              </button>
              <button type="button" className="btn-link" onClick={() => setPending(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      <div className="card-header">
        <button type="button" className="section-toggle" onClick={() => setOpen(!open)}>
          <span>📎 {title || 'Documents'}</span>
          <span className={open ? 'toggle-icon open' : 'toggle-icon'}>▼</span>
        </button>
      </div>
      {open && (
        <div className="card-body">
          {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
          {!docs && <div className="empty-state">Loading…</div>}
          {docs && docs.length === 0 && <div className="empty-state">No documents</div>}
          {docs?.map((d) => (
            <div key={d.id} className="doc-item">
              <button type="button" className="doc-link" onClick={() => openDoc(d)}>📄 {d.display_name}</button>
              <button type="button" className="doc-delete" title="Delete" onClick={() => remove(d)}>✕</button>
            </div>
          ))}
          <div style={{ marginTop: '0.75rem' }}>
            <label className="btn-outline upload-label">
              {uploading ? 'Uploading…' : '+ Upload'}
              <input type="file" hidden disabled={uploading} onChange={pickFile} />
            </label>
          </div>
        </div>
      )}
    </div>
  )
}