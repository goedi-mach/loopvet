import { useState } from 'react'
import AceSuggestions from './AceSuggestions'
import { aceBreedName, aceColorName, breedListId, breedsFor, COLOR_LIST_ID, findAceCode, useAceLists } from '../lib/ace'
import { errText, sbPost } from '../lib/api'
import type { Pet } from '../types'

// Check-in step: confirm (or correct) the pet's ACE breed and color for rabies submission.
// Shows the owner's words next to the app's guess. Confirming also teaches the app that spelling.
export default function AceConfirm({ pet, onSaved }: { pet: Pet; onSaved: () => void | Promise<void> }) {
  const lists = useAceLists()
  const [editing, setEditing] = useState(false)
  const [breed, setBreed] = useState<string | null>(null)
  const [color, setColor] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)

  if (!lists) return <div className="ace-box"><span className="ace-label">ACE</span> Loading breed and color lists…</div>

  const breedName = aceBreedName(lists, pet.ace_breed_code)
  const colorName = aceColorName(lists, pet.ace_color_code)
  // What the boxes show: what the volunteer typed, else the current guess
  const breedText = breed ?? breedName ?? ''
  const colorText = color ?? colorName ?? ''

  async function confirm() {
    const b = findAceCode(breedsFor(lists!, pet.species), breedText)
    const c = findAceCode(lists!.colors, colorText)
    if (!b) return setMsg('Pick a breed from the ACE list (use UNKNOWN if you really don’t know).')
    if (!c) return setMsg('Pick a color from the ACE list (use UNKNOWN COLOR if you really don’t know).')
    setSaving(true)
    setMsg('')
    try {
      await sbPost('rpc/ace_confirm', { p_pet: pet.id, p_breed: b, p_color: c })
      setEditing(false)
      setBreed(null)
      setColor(null)
      await onSaved()
    } catch (err) {
      setMsg(errText(err, 'Could not save'))
    } finally {
      setSaving(false)
    }
  }

  // Confirmed and not being changed: one quiet line
  if (pet.ace_confirmed && !editing) {
    return (
      <div className="ace-box confirmed" onClick={(e) => e.stopPropagation()}>
        <span className="ace-label">ACE ✓</span>
        <span>{breedName || pet.ace_breed_code} · {colorName || pet.ace_color_code}</span>
        <button type="button" className="btn-link" onClick={() => setEditing(true)}>Change</button>
      </div>
    )
  }

  return (
    <div className="ace-box" onClick={(e) => e.stopPropagation()}>
      <AceSuggestions lists={lists} />
      <div className="ace-head">
        <span className="ace-label">ACE</span>
        Confirm breed and color for rabies records
      </div>
      <div className="ace-grid">
        <label className="ace-field">
          <span className="ace-owner">Owner said: <strong>{pet.breed || '—'}</strong></span>
          <input
            list={breedListId(pet.species)}
            value={breedText}
            placeholder="Search ACE breeds…"
            aria-label="ACE breed"
            onChange={(e) => setBreed(e.target.value)}
          />
        </label>
        <label className="ace-field">
          <span className="ace-owner">Owner said: <strong>{pet.colors_markings || '—'}</strong></span>
          <input
            list={COLOR_LIST_ID}
            value={colorText}
            placeholder="Search ACE colors…"
            aria-label="ACE color"
            onChange={(e) => setColor(e.target.value)}
          />
        </label>
      </div>
      {msg && <div className="msg error">{msg}</div>}
      <div className="form-actions">
        <button type="button" className="btn-primary btn-small" disabled={saving} onClick={confirm}>
          {saving ? 'Saving…' : 'Confirm for ACE'}
        </button>
        {pet.ace_confirmed && (
          <button type="button" className="btn-link" onClick={() => { setEditing(false); setBreed(null); setColor(null); setMsg('') }}>
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
