// Port directo de pipeline/src/radar/scoring.py; scoring.test.ts lo compara contra salidas de Python.
import { STATES } from './states'

export type Series = Record<string, number | null> | null
export type Reason =
  | 'sin_demanda' | 'bajo_poder_compra' | 'poblacion_chica' | 'brecha_digital'
  | 'mucha_competencia' | 'sin_datos_competencia' | 'hueco_real' | 'mercado_normal'
export interface Opportunity { state: string; score: number; reason: Reason }

const WEIGHTS = { interest: 0.2, pop: 0.15, spend: 0.15, internet: 0.15, competition: 0.35 } as const
type Key = keyof typeof WEIGHTS
const NEUTRAL = 0.5
const HUECO_REAL_MIN = 65

export function density(counts: Record<string, number>, pop: Record<string, number>): Record<string, number | null> {
  return Object.fromEntries(Object.entries(pop).map(([st, people]) => [st, people && st in counts ? (counts[st] / people) * 100_000 : null]))
}

function normalize(values: Series, log = false): Record<string, number> | null {
  if (!values) return null
  const present = Object.entries(values).filter((e): e is [string, number] => e[1] !== null)
  if (!present.length) return null
  const vals = new Map(present.map(([k, v]) => [k, log ? Math.log10(1 + v) : v]))
  const lo = Math.min(...vals.values())
  const hi = Math.max(...vals.values())
  return Object.fromEntries(
    STATES.map((s) => {
      const v = vals.get(s.code)
      return [s.code, v === undefined || hi === lo ? NEUTRAL : (v - lo) / (hi - lo)]
    }),
  )
}

function reason(f: Partial<Record<Key, number>>, score: number): Reason {
  if ((f.interest ?? NEUTRAL) < 0.25) return 'sin_demanda'
  if ((f.spend ?? NEUTRAL) < 0.3) return 'bajo_poder_compra'
  if ((f.pop ?? NEUTRAL) < 0.15) return 'poblacion_chica'
  if ((f.internet ?? NEUTRAL) < 0.35) return 'brecha_digital'
  if ((f.competition ?? NEUTRAL) > 0.7) return 'mucha_competencia'
  if (f.competition === undefined) return 'sin_datos_competencia'
  if (score >= HUECO_REAL_MIN) return 'hueco_real'
  return 'mercado_normal'
}

/** Índice 0–100 por estado. Una fuente ausente reparte su peso entre las demás.
 *  Sin interés ni competencia solo mediría población y gasto (igual para todo producto): no hay índice. */
export function opportunity(interest: Series, pop: Series, spend: Series, internet: Series, competition: Series): Opportunity[] {
  if (!interest && !competition) return []
  const norm: Record<Key, Record<string, number> | null> = {
    interest: normalize(interest),
    pop: normalize(pop, true),
    spend: normalize(spend),
    internet: normalize(internet),
    competition: normalize(competition),
  }
  const active = (Object.keys(WEIGHTS) as Key[]).filter((k) => norm[k] !== null)
  const total = active.reduce((s, k) => s + WEIGHTS[k], 0)
  const out = STATES.map((s) => {
    const f = Object.fromEntries(active.map((k) => [k, norm[k]![s.code]])) as Partial<Record<Key, number>>
    const raw = active.reduce((sum, k) => sum + WEIGHTS[k] * (k === 'competition' ? 1 - f[k]! : f[k]!), 0)
    const score = total ? Math.round((1000 * raw) / total) / 10 : 0
    return { state: s.code, score, reason: reason(f, score) }
  })
  return out.sort((a, b) => b.score - a.score)
}
