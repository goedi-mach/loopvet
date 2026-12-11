import { useState } from 'react'
import DeferVaccines from './DeferVaccines'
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
      <MicrochipLog pet={pet} onChanged={onPetChanged} />
      <VaccineLog
        pet={pet}
        client={client}
        onLogged={async () => {
          setRefreshKey((k) => k + 1)
          await onLogged()
        }}
      />
      <DeferVaccines pet={pet} refreshKey={refreshKey} onSaved={() => setRefreshKey((k) => k + 1)} />
      <VaccineHistory pet={pet} client={client} editable refreshKey={refreshKey} />
    </>
  )
}