import type { Catalog, CatalogEntry } from './types'
import { VOCAB_EXTRA } from './vocab-extra'

export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function slugify(s: string): string {
  return normalize(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}

/** Errores tolerados según el largo de la palabra. */
function tolerance(word: string): number {
  if (word.length <= 2) return 0
  return word.length <= 4 ? 1 : 2
}

function wordsMatch(query: string[], target: string[]): boolean {
  return query.every((q) => target.some((t) => t.startsWith(q) || levenshtein(q, t) <= tolerance(q)))
}

function scoreEntry(q: string, entry: CatalogEntry): number {
  const qWords = q.split(' ')
  let best = 0
  for (const text of [entry.name, ...entry.synonyms]) {
    const t = normalize(text)
    const s =
      t === q ? 100 : t.startsWith(q) ? 80 : t.includes(q) ? 60 : wordsMatch(qWords, t.split(' ')) ? 40 : 0
    best = Math.max(best, s)
  }
  return best
}

export function searchCatalog(query: string, catalog: Catalog, limit = 8): CatalogEntry[] {
  const q = normalize(query)
  if (!q) return []
  return catalog.products
    .map((entry) => ({ entry, score: scoreEntry(q, entry) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name, 'es'))
    .slice(0, limit)
    .map((x) => x.entry)
}

/** Vocabulario: palabras normalizadas → forma original con acentos. */
export type Vocab = Map<string, string>

export function buildVocab(catalog: Catalog): Vocab {
  const vocab: Vocab = new Map()
  const add = (text: string) => {
    for (const w of text.toLowerCase().split(/\s+/)) {
      const key = normalize(w).replace(/[^a-z0-9]/g, '')
      if (key && !vocab.has(key)) vocab.set(key, w.replace(/[^\p{L}\p{N}]/gu, ''))
    }
  }
  catalog.products.forEach((p) => [p.name, ...p.synonyms].forEach(add))
  VOCAB_EXTRA.forEach(add)
  return vocab
}

/** Devuelve la búsqueda corregida, o null si no hay nada que corregir. */
export function suggest(query: string, vocab: Vocab): string | null {
  const words = normalize(query).split(' ').filter(Boolean)
  let changed = false
  const fixed = words.map((w) => {
    if (vocab.has(w)) return vocab.get(w) as string
    let best: { word: string; dist: number } | null = null
    for (const [key, original] of vocab) {
      if (Math.abs(key.length - w.length) > 2) continue
      const d = levenshtein(w, key)
      if (d <= tolerance(w) && (!best || d < best.dist)) best = { word: original, dist: d }
    }
    if (!best) return w
    changed = true
    return best.word
  })
  return changed ? fixed.join(' ') : null
}
