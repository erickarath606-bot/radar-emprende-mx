import { normalize } from '../data/search'

export interface ProfecoEntry { p: string; s: string; c: string }
export interface ProfecoIndex { month: string; source: string; products: ProfecoEntry[] }
export interface ProfecoItem {
  presentacion: string
  marca: string
  /** Cuántos precios capturó Profeco en el mes. */
  n: number
  min: number
  median: number
  max: number
  /** Mediana en centrales de abasto y mercados (cerca del mayoreo); null si no se midió ahí. */
  abasto: number | null
  cheapest: { chain: string; median: number }[]
}
export interface ProfecoProduct { producto: string; categoria: string; month: string; items: ProfecoItem[] }

const STOP = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'para', 'con', 'y', 'en', 'a', 'al', 'sin', 'p'])
const MAX_MATCHES = 3

/** Palabras sin acentos ni plural («tamales» y «tamal» quedan iguales). */
function words(s: string): string[] {
  return normalize(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 3 ? w.replace(/s$/, '').replace(/e$/, '') : w))
}

/** Productos de Profeco cuyas palabras están todas en el término; solo los más específicos. */
export function matchProfeco(term: string, index: ProfecoEntry[]): ProfecoEntry[] {
  const t = new Set(words(term))
  const hits = index
    .map((e) => ({ e, w: words(e.p) }))
    .filter(({ w }) => w.length > 0 && w.every((x) => t.has(x)))
  const best = Math.max(0, ...hits.map((h) => h.w.length))
  return hits.filter((h) => h.w.length === best).slice(0, MAX_MATCHES).map((h) => h.e)
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} de ${y}` : ym
}
