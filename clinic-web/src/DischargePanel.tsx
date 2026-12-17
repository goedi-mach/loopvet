import { useState } from 'react'
import Checkout from './Checkout'
import DeferVaccines from './DeferVaccines'
import DueToday from './DueToday'
import MicrochipLog from './MicrochipLog'
import VaccineHistory from './VaccineHistory'
import VaccineLog from './VaccineLog'
import type { Client, Pet } from './types'

interface Props {
  pet: Pet
  client: Client
  onLogged: () => Promise<void> | void
  onPetChanged: () => Promise<void> | void
}

// Clinic.tsx renders this with key={pet.id}, so React builds every form below from scratch
// for each pet: nothing typed for one pet can carry over to the next.
export default function DischargePanel({ pet, client, onLogged, onPetChanged }: Props) {
  const [refreshKey, setRefreshKey] = useState(0)

  return (
    <>
      {/* Small action bar right under the pet header: microchip + print links */}
      <div className="pet-toolbar">
        <MicrochipLog pet={pet} onChanged={onPetChanged} />
        <div className="pet-print">
          🖨 Print record:{' '}
          <a href={`/client/${client.id}/print/${pet.id}?lang=en`} target="_blank" rel="noreferrer">English</a>
          {' · '}
          <a href={`/client/${client.id}/print/${pet.id}?lang=es`} target="_blank" rel="noreferrer">Español</a>
        </div>
        <Checkout pet={pet} client={client} onSeen={onLogged} />
      </div>

      <DueToday pet={pet} refreshKey={refreshKey} />

      <VaccineLog
        pet={pet}
        client={client}
        onLogged={async () => {
          setRefreshKey((k) => k + 1)
          await onLogged()
        }}
        footer={<DeferVaccines pet={pet} refreshKey={refreshKey} onSaved={() => setRefreshKey((k) => k + 1)} />}
      />

      <VaccineHistory pet={pet} client={client} editable refreshKey={refreshKey} />
    </>
  )
}