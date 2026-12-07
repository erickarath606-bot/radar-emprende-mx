import { beforeEach, expect, test, vi } from 'vitest'
import worker, { type Env } from './index'

class MemoryKV {
  data = new Map<string, string>()
  meta = new Map<string, unknown>()
  ttl = new Map<string, number | undefined>()
  async get(key: string) { return this.data.get(key) ?? null }
  async getWithMetadata(key: string) { return { value: this.data.get(key) ?? null, metadata: this.meta.get(key) ?? null } }
  async put(key: string, value: string, opts?: { expirationTtl?: number; metadata?: unknown }) {
    this.data.set(key, value)
    this.ttl.set(key, opts?.expirationTtl)
    if (opts?.metadata !== undefined) this.meta.set(key, opts.metadata)
  }
}

class BrokenKV {
  async get() { throw new Error('KV caído') }
  async getWithMetadata() { throw new Error('KV caído') }
  async put() { throw new Error('KV caído') }
}

let denueFailState = ''

let env: Env
let mlStatus = 200
const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
  const url = String(input)
  if (url.includes('mercadolibre.com/oauth')) return Response.json({ access_token: 't' })
  if (url.includes('mercadolibre.com/sites')) {
    if (mlStatus !== 200) return new Response('falla', { status: mlStatus })
    return Response.json({
      paging: { total: 812 },
      results: [
        { price: 129, currency_id: 'MXN', sold_quantity: 100, seller_address: { state: { name: 'Hidalgo' }, city: { name: 'Pachuca' } } },
        { price: 349, currency_id: 'MXN', sold_quantity: 5, seller_address: { state: { name: 'Distrito Federal' }, city: { name: 'Coyoacán' } } },
      ],
    })
  }
  if (denueFailState && url.includes('inegi.org.mx') && url.includes(`/${denueFailState}/1/`)) return new Response('x', { status: 500 })
  if (url.includes('inegi.org.mx/') && url.includes('/13/1/')) {
    return Response.json([{
      Nombre: 'VELAS LUZ', Clase_actividad: 'Comercio al por menor de artículos de regalo', Estrato: '0 a 5 personas',
      Tipo_vialidad: 'CALLE', Calle: 'HIDALGO', Num_Exterior: '12', Colonia: 'CENTRO', CP: '42000',
      Ubicacion: 'Pachuca de Soto, Pachuca de Soto, HIDALGO', Sitio_internet: '', Latitud: '20.1', Longitud: '-98.7',
    }])
  }
  // Así contesta INEGI cuando un estado no tiene negocios: texto, no una lista vacía.
  if (url.includes('inegi.org.mx')) return new Response('No hay resultados. ')
  if (url.includes('serpapi.com/search')) {
    return Response.json({
      shopping_results: [
        { title: 'Vela de soya 200 g', extracted_price: 150, source: 'Liverpool', link: 'https://www.liverpool.com.mx/vela' },
        { title: 'Vela aromática', extracted_price: 100, source: 'Amazon.com.mx', product_link: 'https://www.google.com/shopping/product/1' },
        { title: 'Vela rara', extracted_price: 300, source: 'Tienda X', link: 'javascript:alert(1)' },
        { title: 'Vela de soya 200 g', extracted_price: 150, source: 'Liverpool', link: 'https://www.liverpool.com.mx/vela?dup' }, // Google repite ofertas
        { title: 'Sin precio', source: 'Otra' },
      ],
    })
  }
  if (url.includes('youtube/v3/search')) return Response.json({ pageInfo: { totalResults: 40 }, items: [{ id: { videoId: 'a' } }] })
  if (url.includes('youtube/v3/videos')) return Response.json({ items: [{ statistics: { viewCount: '1200' } }] })
  return new Response('no', { status: 404 })
})

beforeEach(() => {
  mlStatus = 200
  denueFailState = ''
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  env = {
    RADAR_CACHE: new MemoryKV() as unknown as KVNamespace,
    RADAR_QUEUE: new MemoryKV() as unknown as KVNamespace,
    ALLOWED_ORIGINS: 'https://radar-emprende.pages.dev,http://localhost:5173',
    ML_CLIENT_ID: 'id', ML_CLIENT_SECRET: 's', DENUE_TOKEN: 'd', YOUTUBE_KEY: 'y', SERPAPI_KEY: 'k',
  }
})

const call = (q: string, ip = '1.1.1.1', origin = 'http://localhost:5173') =>
  worker.fetch(new Request(`https://w.dev/api/live?q=${encodeURIComponent(q)}`, { headers: { 'CF-Connecting-IP': ip, Origin: origin } }), env)

test('términos de 1 o 61 caracteres → 400', async () => {
  expect((await call('a')).status).toBe(400)
  expect((await call('x'.repeat(61))).status).toBe(400)
})

test('término bloqueado → 400', async () => {
  const r = await call('pistola')
  expect(r.status).toBe(400)
  expect((await r.json() as { error: string }).error).toMatch(/No analizamos/)
})

test('reporte parcial con montos de Mercado Libre y oportunidad sin interés', async () => {
  const r = await call('Velas de soya')
  expect(r.status).toBe(200)
  const body = await r.json() as Record<string, any>
  expect(body).toMatchObject({ slug: 'velas-de-soya', name: 'Velas de soya', partial: true, trends: null, points: null, missing: [] })
  expect(body.marketplace).toMatchObject({ listings: 812, priceP25: 184, priceP75: 294, sellersByState: { HGO: 1, CDMX: 1 } })
  expect(body.competition.byState.HGO.count).toBe(1)
  expect(body.businesses).toEqual({
    total: 1,
    list: [{
      name: 'VELAS LUZ', activity: 'Comercio al por menor de artículos de regalo', size: '0 a 5 personas',
      address: 'CALLE HIDALGO 12, CENTRO, CP 42000', city: 'Pachuca de Soto', state: 'HGO', lat: 20.1, lon: -98.7, web: '', phone: '', email: '',
    }],
    bySize: { '0 a 5 personas': 1 },
    byActivity: [{ name: 'Comercio al por menor de artículos de regalo', count: 1 }],
    suppliers: { total: 0, list: [] },
  })
  expect(body.opportunity).toHaveLength(32)
  expect(r.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
})

test('fuente caída → 200 con missing', async () => {
  mlStatus = 500
  const body = await (await call('velas')).json() as { missing: string[]; marketplace: unknown }
  expect(body.missing).toEqual(['Mercado Libre'])
  expect(body.marketplace).toBeNull()
})

test('la segunda llamada igual sale de caché sin fetch', async () => {
  await call('velas')
  fetchMock.mockClear()
  const r = await call('  VELAS ')
  expect(r.status).toBe(200)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('la 21.ª llamada de la misma IP → 429', async () => {
  for (let i = 0; i < 20; i++) expect((await call(`producto ${i}`)).status).toBe(200)
  const r = await call('otro producto')
  expect(r.status).toBe(429)
  expect((await r.json() as { error: string }).error).toMatch(/Espera una hora/)
})

test('la cola guarda el texto original y no escribe en aciertos de caché', async () => {
  await call('Café de olla')
  await call('cafe de olla', '2.2.2.2')
  const q = env.RADAR_QUEUE as unknown as MemoryKV
  expect(q.data.get('q:cafe de olla')).toBe('1')
  expect(q.meta.get('q:cafe de olla')).toMatchObject({ n: 1, text: 'Café de olla' })
})

test.each(['..', '=cmd', 'a/b', '!!!', 'cafe​teria'])('término %s sin forma de producto → 400', async (q) => {
  expect((await call(q)).status).toBe(400)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('KV caído no tumba la búsqueda', async () => {
  env.RADAR_CACHE = new BrokenKV() as unknown as KVNamespace
  env.RADAR_QUEUE = new BrokenKV() as unknown as KVNamespace
  const r = await call('velas')
  expect(r.status).toBe(200)
  expect(r.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
})

test('con fuentes caídas el caché dura una hora, no un día', async () => {
  mlStatus = 500
  await call('velas')
  expect((env.RADAR_CACHE as unknown as MemoryKV).ttl.get('live:velas')).toBe(3600)
})

test('hay un tope diario de búsquedas nuevas para todo el sitio', async () => {
  const day = new Date().toISOString().slice(0, 10)
  await env.RADAR_CACHE.put(`budget:${day}`, '80')
  const r = await call('velas')
  expect(r.status).toBe(429)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('sin DENUE ni Mercado Libre (ni interés) no se inventa un índice', async () => {
  env.DENUE_TOKEN = undefined
  mlStatus = 500
  const body = (await (await call('velas')).json()) as { opportunity: unknown[] }
  expect(body.opportunity).toEqual([])
})

test('estado sin resultados en DENUE cuenta como cero, no como falla', async () => {
  const body = (await (await call('velas')).json()) as { missing: string[]; competition: { byState: Record<string, { count: number | null }> } }
  expect(body.missing).not.toContain('INEGI DENUE')
  expect(body.competition.byState.COL.count).toBe(0)
})

test('estado donde DENUE falló queda sin dato, no en cero', async () => {
  denueFailState = '06'
  const body = (await (await call('velas')).json()) as { competition: { byState: Record<string, { count: number | null }> } }
  expect(body.competition.byState.COL.count).toBeNull()
})

test('las fuentes externas tienen tiempo límite y los puntos van codificados', async () => {
  await call('tenis 27.5')
  for (const [, init] of fetchMock.mock.calls as unknown as [string, RequestInit | undefined][]) expect(init?.signal).toBeInstanceOf(AbortSignal)
  const denueUrl = (fetchMock.mock.calls as unknown as [string][]).map(([u]) => String(u)).find((u) => u.includes('inegi'))!
  expect(denueUrl).toContain('tenis%2027%2E5')
})

test('origen no permitido no recibe CORS', async () => {
  const r = await call('velas', '1.1.1.1', 'https://otro.sitio')
  expect(r.headers.get('Access-Control-Allow-Origin')).toBeNull()
})

test('otra ruta → 404', async () => {
  const r = await worker.fetch(new Request('https://w.dev/'), env)
  expect(r.status).toBe(404)
})

test('palabras comunes que contienen términos sensibles sí se analizan', async () => {
  expect((await call('vasos de cristal')).status).toBe(200)
  expect((await call('armario de madera')).status).toBe(200)
})

test('sin DENUE, los vendedores de Mercado Libre sirven de competencia (igual que Python)', async () => {
  env.DENUE_TOKEN = undefined
  const body = (await (await call('velas')).json()) as { opportunity: { state: string; reason: string }[]; competition: unknown }
  expect(body.competition).toBeNull()
  expect(body.opportunity).toHaveLength(32)
  expect(body.opportunity.some((o) => o.reason === 'sin_datos_competencia')).toBe(false)
})

const shop = (q: string) =>
  worker.fetch(new Request(`https://w.dev/api/shopping?q=${encodeURIComponent(q)}`, { headers: { 'CF-Connecting-IP': '9.9.9.9', Origin: 'http://localhost:5173' } }), env)

test('Google Shopping: precios por tienda con rango, solo enlaces http(s), y en caché 30 días', async () => {
  const r = await shop('Velas de soya')
  expect(r.status).toBe(200)
  const body = await r.json() as Record<string, any>
  expect(body.items).toEqual([
    { title: 'Vela aromática', price: 100, store: 'Amazon.com.mx', link: 'https://www.google.com/shopping/product/1' },
    { title: 'Vela de soya 200 g', price: 150, store: 'Liverpool', link: 'https://www.liverpool.com.mx/vela' },
    { title: 'Vela rara', price: 300, store: 'Tienda X', link: null },
  ])
  expect(body).toMatchObject({ stores: 3, priceP25: 125, priceMedian: 150, priceP75: 225 })
  const serpUrl = (fetchMock.mock.calls as unknown as [string][]).map(([u]) => String(u)).find((u) => u.includes('serpapi'))!
  expect(serpUrl).toContain('engine=google_shopping')
  expect(serpUrl).toContain('gl=mx')
  expect((env.RADAR_CACHE as unknown as MemoryKV).ttl.get('shop:velas de soya')).toBe(30 * 86_400)

  fetchMock.mockClear()
  expect((await shop('velas de soya')).status).toBe(200)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('Google Shopping se detiene antes de gastar las 250 búsquedas gratis del mes', async () => {
  const month = new Date().toISOString().slice(0, 7)
  await env.RADAR_CACHE.put(`serp:${month}`, '240')
  const r = await shop('velas')
  expect(r.status).toBe(429)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('sin llave de SerpApi, Google Shopping avisa sin romper nada', async () => {
  env.SERPAPI_KEY = undefined
  const r = await shop('velas')
  expect(r.status).toBe(503)
  expect((await r.json() as { error: string }).error).toMatch(/Google Shopping/)
})
