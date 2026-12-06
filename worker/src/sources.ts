// Port de pipeline/src/radar/sources/*.py para una búsqueda en vivo (1 página de Mercado Libre).
import { STATES } from './states'
import { normalize } from './text'

export interface Secrets { ML_TOKEN?: string; ML_CLIENT_ID?: string; ML_CLIENT_SECRET?: string; DENUE_TOKEN?: string; YOUTUBE_KEY?: string }

const ML_SEARCH = 'https://api.mercadolibre.com/sites/MLM/search'
const ML_TOKEN_URL = 'https://api.mercadolibre.com/oauth/token'
const DENUE = 'https://www.inegi.org.mx/app/api/denue/v1/consulta/BuscarEntidad'
const YT_SEARCH = 'https://www.googleapis.com/youtube/v3/search'
const YT_VIDEOS = 'https://www.googleapis.com/youtube/v3/videos'
const ML_PAGE = 50
const DENUE_MAX = 1000
const FETCH_TIMEOUT_MS = 8_000

const BY_NAME = new Map(STATES.map((s) => [normalize(s.name), s.code]))
const ALIASES: Record<string, string> = { mexico: 'MEX', 'edo. de mexico': 'MEX', edomex: 'MEX', 'distrito federal': 'CDMX', cdmx: 'CDMX', df: 'CDMX' }

export function stateCode(name: string | undefined): string | null {
  if (!name) return null
  const key = normalize(name)
  if (BY_NAME.has(key)) return BY_NAME.get(key)!
  if (ALIASES[key]) return ALIASES[key]
  const prefixed = [...BY_NAME.entries()].filter(([n]) => key.startsWith(n + ' ')).sort((a, b) => b[0].length - a[0].length)
  return prefixed[0]?.[1] ?? null
}

/** Igual que pandas.Series.quantile (interpolación lineal). */
export function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.json()) as T
}

type MlItem = { price?: number; currency_id?: string; sold_quantity?: number; seller_address?: { state?: { name?: string } } }

export async function mercadoLibre(term: string, env: Secrets) {
  let token = env.ML_TOKEN
  if (!token && env.ML_CLIENT_ID && env.ML_CLIENT_SECRET) {
    const body = new URLSearchParams({ grant_type: 'client_credentials', client_id: env.ML_CLIENT_ID, client_secret: env.ML_CLIENT_SECRET })
    token = (await json<{ access_token: string }>(ML_TOKEN_URL, { method: 'POST', body })).access_token
  }
  if (!token) throw new Error('sin credenciales')
  const url = `${ML_SEARCH}?q=${encodeURIComponent(term)}&limit=${ML_PAGE}`
  const body = await json<{ paging?: { total?: number }; results?: MlItem[] }>(url, { headers: { Authorization: `Bearer ${token}` } })
  const items = (body.results ?? []).filter((i) => (i.currency_id ?? 'MXN') === 'MXN' && i.price)
  if (!items.length) return null
  const prices = items.map((i) => Number(i.price)).sort((a, b) => a - b)
  const sellersByState: Record<string, number> = {}
  for (const i of items) {
    const st = stateCode(i.seller_address?.state?.name)
    if (st) sellersByState[st] = (sellersByState[st] ?? 0) + 1
  }
  const floors = [...new Set(items.map((i) => i.sold_quantity ?? 0).filter((n) => n > 0))].sort((a, b) => b - a)
  return {
    listings: body.paging?.total ?? items.length,
    priceP25: Math.round(quantile(prices, 0.25) * 100) / 100,
    priceP75: Math.round(quantile(prices, 0.75) * 100) / 100,
    soldRanges: floors.slice(0, 3).map((n) => `+${n} vendidos`),
    sellersByState,
  }
}

export async function denue(term: string, env: Secrets): Promise<Record<string, number>> {
  if (!env.DENUE_TOKEN) throw new Error('sin token')
  const results = await Promise.allSettled(
    STATES.map((s) => json<unknown[]>(`${DENUE}/${encodeURIComponent(term).replace(/\./g, '%2E')}/${s.inegi}/1/${DENUE_MAX}/${env.DENUE_TOKEN}`)),
  )
  const byState: Record<string, number> = {}
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') byState[STATES[i].code] = Array.isArray(r.value) ? r.value.length : 0
  })
  if (!Object.keys(byState).length) throw new Error('ningún estado respondió')
  return byState
}

export async function youtube(term: string, env: Secrets) {
  if (!env.YOUTUBE_KEY) throw new Error('sin llave')
  const q = new URLSearchParams({ part: 'id', q: term, type: 'video', regionCode: 'MX', relevanceLanguage: 'es', maxResults: '25', key: env.YOUTUBE_KEY })
  const body = await json<{ pageInfo?: { totalResults?: number }; items?: { id?: { videoId?: string } }[] }>(`${YT_SEARCH}?${q}`)
  const ids = (body.items ?? []).map((i) => i.id?.videoId).filter(Boolean)
  let views = 0
  if (ids.length) {
    const v = await json<{ items?: { statistics?: { viewCount?: string } }[] }>(`${YT_VIDEOS}?part=statistics&id=${ids.join(',')}&key=${env.YOUTUBE_KEY}`)
    views = (v.items ?? []).reduce((s, i) => s + Number(i.statistics?.viewCount ?? 0), 0)
  }
  return { videos: body.pageInfo?.totalResults ?? 0, views }
}
