import { breedsFor, COLOR_LIST_ID, type AceLists } from '../lib/ace'

// The suggestion lists that breed and color boxes point to with list="…". People can still
// type anything; picking a suggestion just makes the ACE match certain.
export default function AceSuggestions({ lists }: { lists: AceLists | null }) {
  if (!lists) return null
  return (
    <>
      {(['dog', 'cat', 'all'] as const).map((sp) => (
        <datalist key={sp} id={`ace-breeds-${sp}`}>
          {breedsFor(lists, sp === 'all' ? null : sp).map((b) => (
            <option key={b.code} value={b.name} />
          ))}
        </datalist>
      ))}
      <datalist id={COLOR_LIST_ID}>
        {lists.colors.map((c) => (
          <option key={c.code} value={c.name} />
        ))}
      </datalist>
    </>
  )
}
