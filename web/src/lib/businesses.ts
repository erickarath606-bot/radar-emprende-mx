import { normalize } from '../data/search'
import type { Business, ProductReport } from '../data/types'

export interface Share { label: string; count: number; pct: number }

const pct1 = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0)

/** Porcentaje de cada parte sobre el total, de mayor a menor. */
export function shares(counts: Record<string, number>): Share[] {
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  return Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([label, count]) => ({ label, count, pct: pct1(count, total) }))
    .sort((a, b) => b.count - a.count)
}

// El DENUE clasifica por personas ocupadas ("0 a 5 personas", "251 y más personas").
const GROUPS: [number, string][] = [
  [10, 'Micro (hasta 10 personas)'],
  [50, 'Pequeño (11 a 50)'],
  [250, 'Mediano (51 a 250)'],
  [Infinity, 'Grande (más de 250)'],
]

export function sizeGroups(bySize: Record<string, number>): Share[] {
  const grouped: Record<string, number> = {}
  for (const [estrato, n] of Object.entries(bySize)) {
    const low = Number(estrato.match(/\d+/)?.[0])
    const label = Number.isFinite(low) ? GROUPS.find(([max]) => low <= max)![1] : 'Sin dato'
    grouped[label] = (grouped[label] ?? 0) + n
  }
  const order = [...GROUPS.map(([, l]) => l), 'Sin dato']
  return shares(grouped).sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label))
}

type Competition = NonNullable<ProductReport['competition']>['byState']

/** Estados con más negocios y su parte del total nacional. */
export function stateShares(byState: Competition, top: number): Share[] {
  const counts = Object.fromEntries(Object.entries(byState).map(([st, c]) => [st, c.count ?? 0]))
  return shares(counts).slice(0, top)
}

export function filterBusinesses(list: Business[], query: string, state: string): Business[] {
  const q = normalize(query)
  return list.filter(
    (b) => (!state || b.state === state) && (!q || normalize(`${b.name} ${b.city} ${b.activity} ${b.address}`).includes(q)),
  )
}

export function mapsUrl(b: Business): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.lat},${b.lon}`)}`
}

/** Solo http(s): el sitio web viene del registro y no se confía en él. */
export function safeWeb(raw: string): string | null {
  const s = raw.trim()
  if (!s || /\s/.test(s)) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

/** El DENUE guarda el teléfono como texto libre; solo se enlaza si quedan de 8 a 15 dígitos. */
export function telUrl(raw = ''): string | null {
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15 ? `tel:${digits}` : null
}

/** Un correo sencillo, sin parámetros que agreguen destinatarios o texto al mensaje. */
export function mailUrl(raw = ''): string | null {
  const s = raw.trim().toLowerCase()
  return /^[^\s@?&=/:]+@[^\s@?&=/:]+\.[a-z]{2,}$/.test(s) ? `mailto:${s}` : null
}
