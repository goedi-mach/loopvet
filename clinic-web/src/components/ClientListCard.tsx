import type { ReactNode } from 'react'
import type { ClinicList, Filter } from '../hooks/useClinicClients'
import { todayStr } from '../lib/dates'
import { formatAge } from '../lib/petAge'
import type { Client } from '../types'
import { PetTagBadges } from './PetTags'

const STATUS_LABEL: Record<string, string> = { registered: 'Registered', discharged: 'Discharged' }
const FILTERS: Filter[] = ['all', 'registered', 'discharged']
const SPECIES_LABEL: Record<string, string> = { dog: 'Dog', cat: 'Cat' }

// Lowercase without accents, one character per character (so positions line up with the name)
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// The name with the searched-for part highlighted (accents ignored)
function Highlight({ text, query }: { text: string; query: string }) {
  const name = text.normalize('NFC')
  const q = plain(query.trim())
  const at = q ? plain(name).indexOf(q) : -1
  if (at < 0) return <>{name}</>
  return (
    <>
      {name.slice(0, at)}
      <mark className="search-mark">{name.slice(at, at + q.length)}</mark>
      {name.slice(at + q.length)}
    </>
  )
}

function PawIcon() {
  return (
    <svg className="paw-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="5" cy="10" r="2" />
      <circle cx="9.5" cy="5.5" r="2" />
      <circle cx="14.5" cy="5.5" r="2" />
      <circle cx="19" cy="10" r="2" />
      <path d="M12 12c-3 0-5.5 3-5.5 5.5 0 1.7 1.3 2.5 2.8 2.5 1 0 1.7-.5 2.7-.5s1.7.5 2.7.5c1.5 0 2.8-.8 2.8-2.5C17.5 15 15 12 12 12z" />
    </svg>
  )
}

interface Props {
  list: ClinicList
  selectedId: string | null
  onSelect: (c: Client) => void
  // Tapping a pet in the search results: open its owner with that pet selected
  onSelectPet?: (c: Client, petId: string) => void
  headerExtra?: ReactNode
}

export default function ClientListCard({ list, selectedId, onSelect, onSelectPet, headerExtra }: Props) {
  const searching = list.searchPets !== null
  // In search results, an owner not on this clinic's list gets "Not today" instead of an old status
  const onClinicList = (c: Client) => !list.listDate || c.event_date === list.listDate || c.event_date === todayStr()
  const matchedPets = searching ? Object.values(list.searchPets!).reduce((n, g) => n + g.matched.length, 0) : 0

  return (
    <div>
      {list.count !== null && (
        <div className="today-count">
          👥 {list.count} owner{list.count === '1' ? '' : 's'} registered today
        </div>
      )}
      <div className="card">
        <div className="card-header">
          <span>🔍 Search Clients &amp; Pets</span>
          {headerExtra}
        </div>
        <div className="card-body">
          <div className="filter-row">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                className={!searching && list.filter === f ? 'filter-btn active' : 'filter-btn'}
                onClick={() => list.setFilter(f)}
              >
                {f === 'all' ? 'All' : STATUS_LABEL[f]}
              </button>
            ))}
          </div>

          <div className="search-wrap">
            <input
              type="text"
              value={list.query}
              placeholder="Owner or pet name, email, or phone…"
              aria-label="Search owners and pets"
              onChange={(e) => list.setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && list.search()}
            />
            <button type="button" className="btn-search" onClick={list.search}>Search</button>
          </div>

          {searching && list.clients.length > 0 && (
            <div className="search-summary">
              {list.clients.length} owner{list.clients.length === 1 ? '' : 's'}
              {matchedPets > 0 && ` · ${matchedPets} matching pet${matchedPets === 1 ? '' : 's'}`}
            </div>
          )}

          <ul className="client-list">
            {list.listMsg && <li className="empty-state">{list.listMsg}</li>}
            {list.clients.map((c) => {
              const group = list.searchPets?.[c.id]
              return (
                <li
                  key={c.id}
                  className={c.id === selectedId ? 'client-item selected' : 'client-item'}
                  style={c.archived ? { opacity: 0.45 } : undefined}
                  onClick={() => onSelect(c)}
                >
                  <div className="client-row">
                    <div className="client-name">{searching ? <Highlight text={c.name} query={list.query} /> : c.name}</div>
                    {c.archived ? (
                      <span className="badge badge-archived">Archived</span>
                    ) : searching && !onClinicList(c) ? (
                      <span className="badge badge-archived">Not today</span>
                    ) : (
                      c.status && STATUS_LABEL[c.status] && (
                        <span className={`badge badge-${c.status}`}>{STATUS_LABEL[c.status]}</span>
                      )
                    )}
                  </div>
                  <div className="client-meta">
                    {[c.phone, c.email].filter(Boolean).join(' · ') || 'No contact info'}
                  </div>
                  {group && group.pets.length > 0 && (
                    <div className="search-pets">
                      {group.pets.map((p) => {
                        const matched = group.matched.includes(p.id)
                        const details = [p.species ? SPECIES_LABEL[p.species] || p.species : null, formatAge(p)].filter(Boolean).join(' · ')
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className={matched ? 'search-pet matched' : 'search-pet'}
                            onClick={(e) => {
                              e.stopPropagation()
                              if (onSelectPet) onSelectPet(c, p.id)
                              else onSelect(c)
                            }}
                          >
                            <PawIcon />
                            <span className="search-pet-name">{p.name}</span>
                            <PetTagBadges tags={p.tags} />
                            {details && <span className="search-pet-meta">· {details}</span>}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </div>
  )
}
