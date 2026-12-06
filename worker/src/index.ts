import staticData from '../../web/public/data/static.json'
import { density, opportunity } from './scoring'
import { denue, mercadoLibre, youtube, type Secrets } from './sources'
import { normalize, slugify } from './text'

export interface Env extends Secrets {
  RADAR_CACHE: KVNamespace
  RADAR_QUEUE: KVNamespace
  ALLOWED_ORIGINS: string
}

const MIN_LEN = 2
const MAX_LEN = 60
const CACHE_TTL = 86_400
const RATE_LIMIT = 20
const HOUR = 3_600
// Productos que el sitio no analiza; se comparan por palabra completa ya normalizada.
const BLOCKED = new Set(['pistola', 'pistolas', 'arma', 'armas', 'rifle', 'municiones', 'cocaina', 'fentanilo', 'metanfetamina', 'heroina', 'explosivos'])

const POPULATION = staticData.population as Record<string, number>
const INTERNET = staticData.internet as Record<string, number>
const SPEND = (staticData.spend as Record<string, Record<string, number>>).gasto_total

function cors(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim())
  return origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}
}

function reply(body: unknown, status: number, headers: Record<string, string>): Response {
  return Response.json(body, { status, headers: { ...headers, 'Cache-Control': 'no-store' } })
}

async function bump(kv: KVNamespace, key: string, ttl?: number): Promise<number> {
  const n = Number((await kv.get(key)) ?? 0) + 1
  await kv.put(key, String(n), ttl ? { expirationTtl: ttl } : undefined)
  return n
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

async function build(term: string, env: Env) {
  const [ml, dn, yt] = await Promise.allSettled([mercadoLibre(term, env), denue(term, env), youtube(term, env)])
  const missing: string[] = []
  if (ml.status === 'rejected') missing.push('Mercado Libre')
  if (dn.status === 'rejected') missing.push('INEGI DENUE')
  if (yt.status === 'rejected') missing.push('YouTube')
  const counts = dn.status === 'fulfilled' ? dn.value : null
  const per100k = counts ? density(counts, POPULATION) : null
  const date = today()
  const sources = [
    { name: 'INEGI Censo 2020', url: 'https://www.inegi.org.mx/programas/ccpv/2020/', date },
    { name: 'INEGI ENIGH 2024', url: 'https://www.inegi.org.mx/programas/enigh/nc/2024/', date },
    { name: 'INEGI ENDUTIH 2024', url: 'https://www.inegi.org.mx/programas/endutih/2024/', date },
    ...(ml.status === 'fulfilled' ? [{ name: 'Mercado Libre', url: 'https://www.mercadolibre.com.mx/', date }] : []),
    ...(counts ? [{ name: 'INEGI DENUE', url: 'https://www.inegi.org.mx/app/mapa/denue/', date }] : []),
    ...(yt.status === 'fulfilled' ? [{ name: 'YouTube', url: 'https://www.youtube.com/', date }] : []),
  ]
  return {
    slug: slugify(term),
    name: term.charAt(0).toUpperCase() + term.slice(1),
    updated: date,
    partial: true,
    trends: null,
    marketplace: ml.status === 'fulfilled' ? ml.value : null,
    competition: counts
      ? { byState: Object.fromEntries(Object.entries(counts).map(([st, n]) => [st, { count: n, per100k: per100k?.[st] ?? null }])) }
      : null,
    social: yt.status === 'fulfilled' ? yt.value : null,
    opportunity: opportunity(null, POPULATION, SPEND, INTERNET, per100k),
    points: null,
    sources,
    missing,
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const headers = cors(request.headers.get('Origin'), env)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET' } })
    if (url.pathname !== '/api/live' || request.method !== 'GET') return reply({ error: 'Ruta no encontrada.' }, 404, headers)

    const term = (url.searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim()
    const key = normalize(term)
    if (term.length < MIN_LEN || term.length > MAX_LEN) {
      return reply({ error: `Escribe entre ${MIN_LEN} y ${MAX_LEN} caracteres.` }, 400, headers)
    }
    if (key.split(' ').some((w) => BLOCKED.has(w))) {
      return reply({ error: 'No analizamos ese tipo de producto.' }, 400, headers)
    }

    const ip = request.headers.get('CF-Connecting-IP') ?? 'sin-ip'
    const hour = Math.floor(Date.now() / 1000 / HOUR)
    if ((await bump(env.RADAR_CACHE, `rl:${ip}:${hour}`, HOUR * 2)) > RATE_LIMIT) {
      return reply({ error: 'Hiciste muchas búsquedas nuevas. Espera una hora o elige un producto del catálogo.' }, 429, headers)
    }
    await bump(env.RADAR_QUEUE, `q:${key}`)

    const cached = await env.RADAR_CACHE.get(`live:${key}`)
    if (cached) return new Response(cached, { headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

    const report = await build(term, env)
    await env.RADAR_CACHE.put(`live:${key}`, JSON.stringify(report), { expirationTtl: CACHE_TTL })
    return reply(report, 200, headers)
  },
}
