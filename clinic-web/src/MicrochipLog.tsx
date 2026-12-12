import { useState } from 'react'
import { sbPatch } from './lib/api'
import type { Pet } from './types'

interface Props {
  pet: Pet
  onChanged: () => Promise<void> | void
}

// Compact microchip control that sits right under the pet header.
// Shows a badge when a chip is on file, or a "+ Microchip" button that opens a one-line form.
export default function MicrochipLog({ pet, onChanged }: Props) {
  const [formOpen, setFormOpen] = useState(false)
  const [number, setNumber] = useState('')
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)

  function openForm() {
    setNumber(pet.microchip_number || '')
    setMsg(null)
    setFormOpen(true)
  }

  async function save() {
    const n = number.trim()
    if (!n) return setMsg({ type: 'error', text: 'Please enter a microchip number.' })
    if (!/^\d+$/.test(n)) return setMsg({ type: 'error', text: 'Microchip numbers contain digits only.' })
    if (n.length !== 15 && !confirm(`That number has ${n.length} digits, not 15. Save it anyway?`)) return

    setSaving(true)
    setMsg(null)
    try {
      const rows = await sbPatch(`pets?id=eq.${pet.id}`, { microchipped: 'yes', microchip_number: n })
      if (!rows.length) throw new Error('Save was not allowed')
      setMsg({ type: 'success', text: `Microchip ${n} saved for ${pet.name}!` })
      setFormOpen(false)
      setNumber('')
      await onChanged()
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Save failed' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pet-tool">
      {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
      {formOpen ? (
        <div className="pet-tool-form">
          <div className="form-field">
            <label>Microchip Number *</label>
            <input
              autoFocus
              value={number}
              inputMode="numeric"
              maxLength={15}
              placeholder="985112345678901"
              onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div className="form-actions">
            <button type="button" className="btn-primary btn-small" disabled={saving} onClick={save}>
              {saving ? 'Saving…' : 'Save Microchip'}
            </button>
            <button type="button" className="btn-link" onClick={() => setFormOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="pet-tool-row">
          {pet.microchip_number && <span className="chip-badge">🔖 Chip {pet.microchip_number}</span>}
          <button type="button" className="btn-outline" onClick={openForm}>
            {pet.microchip_number ? '✏️ Edit microchip' : '+ Microchip'}
          </button>
        </div>
      )}
    </div>
  )
}