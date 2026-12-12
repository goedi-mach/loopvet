import { useDueForPets } from './hooks/useDueForPets'
import type { Pet } from './types'

interface Props {
  pet: Pet
  refreshKey: number
}

// "What's due" for the selected pet, shown automatically. Updates after a vaccine is logged or flagged.
export default function DueToday({ pet, refreshKey }: Props) {
  const all = useDueForPets([pet], refreshKey)
  const due = all ? all[pet.id] : undefined

  return (
    <div className="card due-card">
      <div className="card-body">
        <div className="due-card-title">What's due for {pet.name}</div>
        {!all && <div className="empty-state">Checking…</div>}
        {all && !due && <div className="empty-state error">Couldn't check what's due. History below still has the records.</div>}
        {due && due.length === 0 && <div className="empty-state">No vaccines are set up for this species.</div>}
        {due && due.length > 0 && (
          <div className="due-results">
            {due.map((r) => (
              <div key={r.base} className="due-row">
                <strong>{r.base}</strong>
                <span className={`due-tag ${r.tag}`}>{r.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}