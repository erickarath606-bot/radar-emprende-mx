// Port de pipeline/src/radar/sources/*.py para una búsqueda en vivo (1 página de Mercado Libre).
import { STATES } from './states'
import { normalize } from './text'

export interface Secrets { ML_TOKEN?: string; ML_CLIENT_ID?: string; ML_CLIENT_SECRET?: string; DENUE_TOKEN?: string; YOUTUBE_KEY?: string; SERPAPI_KEY?: string }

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

type DenueRow = Record<string, string | undefined>
export interface Business { name: string; activity: string; size: string; address: string; city: string; state: string; lat: number; lon: number; web: string; phone: string; email: string }
export interface Businesses {
  total: number; list: Business[]; bySize: Record<string, number>; byActivity: { name: string; count: number }[]
  suppliers: { total: number; list: Business[] }
}

const LIST_MAX = 400
const TOP_ACTIVITIES = 8
const SUPPLIER_MAX = 150
// Igual que denue.py: quien vende al por mayor o fabrica/produce puede surtir; el comercio al por menor es competencia.
const SUPPLIER = /al por mayor|fabricaci|elaboraci|producci|confecci|cultivo|cr[ií]a de/i
const isSupplier = (activity: string | undefined) => SUPPLIER.test(activity ?? '')
const clean = (v: string | undefined) => (v ?? '').trim()

function coord(raw: string | undefined): number | null {
  const v = Number(clean(raw))
  return clean(raw) && Number.isFinite(v) && v !== 0 ? v : null
}

/** Port de business() en pipeline/src/radar/sources/denue.py; null si no trae coordenadas. */
export function business(row: DenueRow, state: string): Business | null {
  const lat = coord(row.Latitud)
  const lon = coord(row.Longitud)
  if (lat === null || lon === null) return null
  const street = [row.Tipo_vialidad, row.Calle, row.Num_Exterior].map(clean).filter(Boolean).join(' ')
  const address = [street, clean(row.Colonia), clean(row.CP) ? `CP ${clean(row.CP)}` : ''].filter(Boolean).join(', ')
  const place = clean(row.Ubicacion).split(',').map((p) => p.trim())
  return {
    name: clean(row.Nombre), activity: clean(row.Clase_actividad), size: clean(row.Estrato), address,
    city: place.length > 1 ? place[1] : place[0], state, lat, lon, web: clean(row.Sitio_internet),
    phone: clean(row.Telefono), email: clean(row.Correo_e).toLowerCase(),
  }
}

/** Toma negocios por turnos entre estados para que el mapa no se llene de uno solo. */
export function sample(byState: Business[][], n: number): Business[] {
  const out: Business[] = []
  for (let i = 0; out.length < n && byState.some((l) => i < l.length); i++) {
    for (const l of byState) if (i < l.length && out.length < n) out.push(l[i])
  }
  return out
}

/** INEGI contesta con texto «No hay resultados.» cuando un estado no tiene negocios; eso es 0, no una falla. */
async function denueRows(url: string): Promise<DenueRow[]> {
  const r = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const text = await r.text()
  if (/^\s*No hay resultados/i.test(text)) return []
  return JSON.parse(text) as DenueRow[]
}

const tally = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1)

export async function denue(term: string, env: Secrets): Promise<{ byState: Record<string, number>; businesses: Businesses }> {
  if (!env.DENUE_TOKEN) throw new Error('sin token')
  const results = await Promise.allSettled(
    STATES.map((s) => denueRows(`${DENUE}/${encodeURIComponent(term).replace(/\./g, '%2E')}/${s.inegi}/1/${DENUE_MAX}/${env.DENUE_TOKEN}`)),
  )
  const byState: Record<string, number> = {}
  const listed: Business[][] = []
  const sizes = new Map<string, number>()
  const activities = new Map<string, number>()
  let supplierTotal = 0
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled') return
    const rows = Array.isArray(r.value) ? r.value : []
    byState[STATES[i].code] = rows.length
    listed.push(rows.map((row) => business(row, STATES[i].code)).filter((b): b is Business => b !== null))
    for (const row of rows) {
      tally(sizes, clean(row.Estrato) || 'Sin dato')
      tally(activities, clean(row.Clase_actividad) || 'Sin dato')
      if (isSupplier(row.Clase_actividad)) supplierTotal++
    }
  })
  if (!Object.keys(byState).length) {
    // El motivo (código HTTP o respuesta que no es JSON) va al log; la URL no, porque lleva el token.
    const first = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    throw new Error(`ningún estado respondió: ${first?.reason instanceof Error ? first.reason.message : 'sin detalle'}`)
  }
  return {
    byState,
    businesses: {
      total: Object.values(byState).reduce((a, b) => a + b, 0),
      list: sample(listed, LIST_MAX),
      bySize: Object.fromEntries(sizes),
      byActivity: [...activities].sort((a, b) => b[1] - a[1]).slice(0, TOP_ACTIVITIES).map(([name, count]) => ({ name, count })),
      suppliers: { total: supplierTotal, list: sample(listed.map((l) => l.filter((b) => isSupplier(b.activity))), SUPPLIER_MAX) },
    },
  }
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
