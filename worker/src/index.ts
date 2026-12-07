import staticData from '../../web/public/data/static.json'
import { density, opportunity } from './scoring'
import { googleShopping } from './shopping'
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
const DEGRADED_TTL = 3_600 // si faltó alguna fuente, se vuelve a intentar en una hora
// Cada búsqueda nueva gasta ~100 unidades de YouTube (10 000 al día) y ~36 llamadas externas.
const DAILY_BUILDS = 80
const RATE_LIMIT = 20
const HOUR = 3_600
// Plan gratis de SerpApi: 250 búsquedas al mes. Se para antes y cada resultado se guarda 30 días.
const SHOP_MONTHLY = 240
const SHOP_TTL = 30 * 86_400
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

// Solo letras (con acentos), números, espacios y . - ' ; al menos una letra. Lo que pasa se publica.
const TERM_SHAPE = /^[0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ .\-']+$/
const HAS_LETTER = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/

/** KV puede fallar o agotar su cuota diaria: contar y encolar nunca debe tumbar la respuesta. */
async function safely<T>(work: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await work()
  } catch {
    return fallback
  }
}

async function bump(kv: KVNamespace, key: string, ttl?: number): Promise<number> {
  return safely(async () => {
    const n = Number((await kv.get(key)) ?? 0) + 1
    await kv.put(key, String(n), ttl ? { expirationTtl: ttl } : undefined)
    return n
  }, 0)
}

async function enqueue(kv: KVNamespace, key: string, text: string): Promise<void> {
  await safely(async () => {
    const { metadata } = await kv.getWithMetadata<{ n?: number; t?: number; text?: string }>(`q:${key}`)
    const n = (metadata?.n ?? 0) + 1
    await kv.put(`q:${key}`, String(n), { metadata: { n, t: metadata?.t ?? Date.now(), text: metadata?.text ?? text } })
  }, undefined)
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
  for (const [name, r] of [['Mercado Libre', ml], ['INEGI DENUE', dn], ['YouTube', yt]] as const) {
    if (r.status === 'rejected') console.error(`fuente caída: ${name}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`)
  }
  const counts = dn.status === 'fulfilled' ? dn.value.byState : null
  const per100k = counts ? density(counts, POPULATION) : null
  // Sin DENUE, la competencia en línea sustituye (igual que pipeline/src/radar/build.py).
  const sellers = ml.status === 'fulfilled' ? ml.value?.sellersByState : undefined
  // Un estado sin vendedores tiene 0, no "sin dato".
  const onlineCompetition = !counts && sellers
    ? density(Object.fromEntries(Object.keys(POPULATION).map((st) => [st, sellers[st] ?? 0])), POPULATION)
    : null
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
      ? { byState: Object.fromEntries(Object.keys(POPULATION).map((st) => [st, { count: counts[st] ?? null, per100k: per100k?.[st] ?? null }])) }
      : null,
    social: yt.status === 'fulfilled' ? yt.value : null,
    opportunity: opportunity(null, POPULATION, SPEND, INTERNET, per100k ?? onlineCompetition),
    points: null,
    businesses: dn.status === 'fulfilled' ? dn.value.businesses : null,
    sources,
    missing,
  }
}

async function handle(request: Request, env: Env, headers: Record<string, string>): Promise<Response> {
  const url = new URL(request.url)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET' } })
  const route = request.method === 'GET' ? url.pathname : ''
  if (route !== '/api/live' && route !== '/api/shopping') return reply({ error: 'Ruta no encontrada.' }, 404, headers)

  const term = (url.searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim()
  const key = normalize(term)
  if (term.length < MIN_LEN || term.length > MAX_LEN) {
    return reply({ error: `Escribe entre ${MIN_LEN} y ${MAX_LEN} caracteres.` }, 400, headers)
  }
  if (!TERM_SHAPE.test(term) || !HAS_LETTER.test(term)) {
    return reply({ error: 'Usa solo letras, números y espacios.' }, 400, headers)
  }
  if (key.split(/[\s.\-']+/).some((w) => BLOCKED.has(w))) {
    return reply({ error: 'No analizamos ese tipo de producto.' }, 400, headers)
  }

  if (route === '/api/shopping') return shopping(term, key, request, env, headers)

  const cached = await safely(() => env.RADAR_CACHE.get(`live:${key}`), null)
  if (cached) return new Response(cached, { headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

  const ip = request.headers.get('CF-Connecting-IP') ?? 'sin-ip'
  const hour = Math.floor(Date.now() / 1000 / HOUR)
  if ((await bump(env.RADAR_CACHE, `rl:${ip}:${hour}`, HOUR * 2)) > RATE_LIMIT) {
    return reply({ error: 'Hiciste muchas búsquedas nuevas. Espera una hora o elige un producto del catálogo.' }, 429, headers)
  }
  if ((await bump(env.RADAR_CACHE, `budget:${today()}`, 2 * 86_400)) > DAILY_BUILDS) {
    return reply({ error: 'La búsqueda en vivo llegó a su límite de hoy. Tu producto queda anotado si lo buscas mañana; mientras, elige uno del catálogo.' }, 429, headers)
  }
  await enqueue(env.RADAR_QUEUE, key, term)

  const report = await build(term, env)
  const ttl = report.missing.length ? DEGRADED_TTL : CACHE_TTL
  await safely(() => env.RADAR_CACHE.put(`live:${key}`, JSON.stringify(report), { expirationTtl: ttl }), undefined)
  return reply(report, 200, headers)
}

async function shopping(term: string, key: string, request: Request, env: Env, headers: Record<string, string>): Promise<Response> {
  if (!env.SERPAPI_KEY) return reply({ error: 'Google Shopping todavía no está conectado.' }, 503, headers)
  const cached = await safely(() => env.RADAR_CACHE.get(`shop:${key}`), null)
  if (cached) return new Response(cached, { headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

  const ip = request.headers.get('CF-Connecting-IP') ?? 'sin-ip'
  if ((await bump(env.RADAR_CACHE, `rl:${ip}:${Math.floor(Date.now() / 1000 / HOUR)}`, HOUR * 2)) > RATE_LIMIT) {
    return reply({ error: 'Hiciste muchas búsquedas nuevas. Espera una hora.' }, 429, headers)
  }
  const month = new Date().toISOString().slice(0, 7)
  const used = Number((await safely(() => env.RADAR_CACHE.get(`serp:${month}`), null)) ?? 0)
  if (used >= SHOP_MONTHLY) {
    return reply({ error: 'Se acabaron las búsquedas gratis de Google Shopping de este mes. Vuelven el día 1.' }, 429, headers)
  }
  await bump(env.RADAR_CACHE, `serp:${month}`, 40 * 86_400)
  const result = { term, ...((await googleShopping(term, env.SERPAPI_KEY)) ?? { items: [], stores: 0 }) }
  await safely(() => env.RADAR_CACHE.put(`shop:${key}`, JSON.stringify(result), { expirationTtl: SHOP_TTL }), undefined)
  return reply(result, 200, headers)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers = cors(request.headers.get('Origin'), env)
    try {
      return await handle(request, env, headers)
    } catch (e) {
      console.error('radar-live', e instanceof Error ? e.message : e) // se ve en wrangler tail
      return reply({ error: 'La búsqueda en vivo no respondió. Intenta de nuevo en unos minutos.' }, 503, headers)
    }
  },
}
