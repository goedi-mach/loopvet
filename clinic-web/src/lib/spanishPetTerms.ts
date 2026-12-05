// Spanish → English for the pet details people type when they register (colors/markings
// and breed), so volunteers, staff and rabies certificates see English.
// A built-in word list (no translation service, so it works on the public form and costs
// nothing). Words it doesn't know are left exactly as typed, and English input passes
// through unchanged, so it's safe to run on every registration.

type Species = string | null | undefined

// Accent- and case-insensitive key: "Café" → "cafe"
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// ── Colors and markings ────────────────────────────────────────

const COLORS: Record<string, string> = {
  blanco: 'white', blanca: 'white', blancos: 'white', blancas: 'white',
  negro: 'black', negra: 'black', negros: 'black', negras: 'black',
  cafe: 'brown', cafes: 'brown', marron: 'brown', marrones: 'brown', castano: 'brown', castana: 'brown',
  chocolate: 'chocolate', canela: 'tan', bronceado: 'tan',
  gris: 'gray', grises: 'gray', plateado: 'silver', plateada: 'silver', azul: 'blue', azulado: 'bluish',
  naranja: 'orange', naranjas: 'orange', anaranjado: 'orange', anaranjada: 'orange',
  amarillo: 'yellow', amarilla: 'yellow', dorado: 'golden', dorada: 'golden',
  rubio: 'blond', rubia: 'blond', rojo: 'red', roja: 'red', rojizo: 'reddish', rojiza: 'reddish',
  crema: 'cream', beis: 'beige', beige: 'beige', arena: 'sand', leonado: 'fawn', leonada: 'fawn',
  tricolor: 'tricolor', bicolor: 'bicolor', carey: 'tortoiseshell', calico: 'calico',
}

// Shades come after the color in Spanish ("café claro") and before it in English
const SHADES: Record<string, string> = {
  claro: 'light', clara: 'light', claros: 'light', claras: 'light',
  oscuro: 'dark', oscura: 'dark', oscuros: 'dark', oscuras: 'dark',
}

// Body parts and patterns; in Spanish the color follows them ("manchas blancas")
const NOUNS: Record<string, string> = {
  manchas: 'spots', mancha: 'spot', rayas: 'stripes', raya: 'stripe', puntos: 'dots',
  pecho: 'chest', patas: 'paws', pata: 'paw', cara: 'face', cola: 'tail', orejas: 'ears', oreja: 'ear',
  nariz: 'nose', ojos: 'eyes', ojo: 'eye', barriga: 'belly', panza: 'belly', vientre: 'belly',
  espalda: 'back', lomo: 'back', cuello: 'neck', cabeza: 'head', hocico: 'muzzle',
  calcetines: 'socks', botas: 'boots', guantes: 'mittens', pelo: 'hair', mascara: 'mask',
}

const WORDS: Record<string, string> = {
  y: 'and', con: 'with', sin: 'without', de: 'of', en: 'on', el: 'the', la: 'the', los: 'the', las: 'the',
  un: 'a', una: 'a', muy: 'very', poco: 'a little', algo: 'some',
  manchado: 'spotted', manchada: 'spotted', moteado: 'speckled', moteada: 'speckled',
  rayado: 'striped', rayada: 'striped', liso: 'solid', lisa: 'solid', solido: 'solid', solida: 'solid',
  largo: 'long', larga: 'long', corto: 'short', corta: 'short', mediano: 'medium', mediana: 'medium',
  pequeno: 'small', pequena: 'small', grande: 'large', todo: 'all', toda: 'all',
}

// Cats are "tabby", dogs are "brindle"
const STRIPED_BY_SPECIES = (species: Species) => (species === 'cat' ? 'tabby' : 'brindle')

function translateWord(word: string, species: Species): string | null {
  const k = fold(word)
  if (k === 'atigrado' || k === 'atigrada') return STRIPED_BY_SPECIES(species)
  return COLORS[k] ?? SHADES[k] ?? NOUNS[k] ?? WORDS[k] ?? null
}

// Keep the original's capital first letter ("Blanco" → "White")
const matchCase = (original: string, english: string) =>
  /^\p{Lu}/u.test(original) ? english.charAt(0).toUpperCase() + english.slice(1) : english

export function translateColors(text: string, species?: Species): string {
  // Words and everything between them (spaces, commas, slashes…), in order
  const parts = text.split(/([\p{L}]+)/u)
  const words: { i: number; w: string }[] = []
  parts.forEach((p, i) => {
    if (/^\p{L}+$/u.test(p)) words.push({ i, w: p })
  })
  if (!words.some(({ w }) => translateWord(w, species))) return text // nothing Spanish here

  const out = [...parts]
  for (let n = 0; n < words.length; n++) {
    const cur = words[n]
    const next = words[n + 1]
    const k = fold(cur.w)
    const nk = next ? fold(next.w) : ''
    // "manchas blancas" → "white spots", "café claro" → "light brown"
    const swap =
      next &&
      ((NOUNS[k] && (COLORS[nk] || nk === 'atigrado' || nk === 'atigrada')) || ((COLORS[k] || k === 'atigrado' || k === 'atigrada') && SHADES[nk]))
    if (swap) {
      const first = translateWord(next.w, species)!
      const second = translateWord(cur.w, species)!
      out[cur.i] = matchCase(cur.w, first)
      out[next.i] = second
      n++
      continue
    }
    const t = translateWord(cur.w, species)
    if (t) out[cur.i] = matchCase(cur.w, t)
  }
  return out.join('')
}

// ── Breeds ─────────────────────────────────────────────────────

// Whole names, checked first (longest first). Keys are accent-folded, lowercase.
const BREED_PHRASES: [string, string][] = [
  ['domestico de pelo corto', 'Domestic Shorthair'], ['domestico pelo corto', 'Domestic Shorthair'],
  ['domestico de pelo largo', 'Domestic Longhair'], ['domestico pelo largo', 'Domestic Longhair'],
  ['domestico de pelo mediano', 'Domestic Medium Hair'],
  ['pelo corto', 'Shorthair'], ['pelo largo', 'Longhair'],
  ['pastor aleman', 'German Shepherd'], ['pastor australiano', 'Australian Shepherd'],
  ['pastor belga', 'Belgian Shepherd'], ['pastor ingles', 'English Shepherd'],
  ['bulldog frances', 'French Bulldog'], ['bulldog ingles', 'English Bulldog'], ['bulldog americano', 'American Bulldog'],
  ['husky siberiano', 'Siberian Husky'], ['gran danes', 'Great Dane'], ['san bernardo', 'Saint Bernard'],
  ['cobrador dorado', 'Golden Retriever'], ['perro salchicha', 'Dachshund'], ['salchicha', 'Dachshund'],
  ['caniche', 'Poodle'], ['maltes', 'Maltese'], ['pequines', 'Pekingese'], ['pomerania', 'Pomeranian'],
  ['dalmata', 'Dalmatian'], ['galgo', 'Greyhound'], ['yorkshire', 'Yorkshire Terrier'],
  ['siames', 'Siamese'], ['persa', 'Persian'], ['bengali', 'Bengal'], ['azul ruso', 'Russian Blue'],
  ['gato comun', 'Domestic'], ['perro comun', 'Mixed breed'], ['comun', 'Domestic'], ['domestico', 'Domestic'], ['domestica', 'Domestic'],
  ['raza mixta', 'Mixed breed'], ['mestizo', 'Mixed breed'], ['mestiza', 'Mixed breed'], ['criollo', 'Mixed breed'],
  ['criolla', 'Mixed breed'], ['callejero', 'Mixed breed'], ['callejera', 'Mixed breed'], ['mixto', 'Mixed breed'],
  ['mixta', 'Mixed breed'], ['no se', 'Unknown'], ['desconocido', 'Unknown'], ['desconocida', 'Unknown'],
]

export function translateBreed(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return text
  const k = fold(trimmed).replace(/\s+/g, ' ')
  const whole = BREED_PHRASES.find(([es]) => es === k)
  if (whole) return whole[1]
  // "mezcla de chihuahua" / "chihuahua mezcla" / "cruza de labrador" → "Chihuahua mix"
  const mix = k.match(/^(?:mezcla|mezclado|mezclada|cruza|cruce)(?: de| con)? (.+)$/) || k.match(/^(.+?) (?:mezcla|mezclado|mezclada|cruza)$/)
  if (mix) {
    const inner = translateBreed(mix[1])
    const name = inner === mix[1] ? mix[1].replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : inner
    return `${name} mix`
  }
  // A known name inside a longer answer ("pastor aleman con husky") – replace phrase by phrase
  let out = trimmed
  for (const [es, en] of [...BREED_PHRASES].sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`(^|[^\\p{L}])${es.replace(/ /g, '\\s+')}(?=$|[^\\p{L}])`, 'giu')
    const folded = fold(out)
    if (re.test(folded)) {
      // Rebuild using positions found on the folded text (folding keeps the length)
      re.lastIndex = 0
      let result = ''
      let last = 0
      for (const m of folded.matchAll(re)) {
        const start = m.index! + m[1].length
        result += out.slice(last, start) + en
        last = start + m[0].length - m[1].length
      }
      out = result + out.slice(last)
    }
  }
  return out.replace(/\s+y\s+/giu, ' and ').replace(/\s+con\s+/giu, ' with ')
}
