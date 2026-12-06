import { beforeEach, expect, test, vi } from 'vitest'
import worker, { type Env } from './index'

class MemoryKV {
  data = new Map<string, string>()
  async get(key: string) { return this.data.get(key) ?? null }
  async put(key: string, value: string) { this.data.set(key, value) }
}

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
  if (url.includes('inegi.org.mx')) return Response.json([{ Ubicacion: 'Pachuca de Soto, Pachuca de Soto, HIDALGO' }])
  if (url.includes('youtube/v3/search')) return Response.json({ pageInfo: { totalResults: 40 }, items: [{ id: { videoId: 'a' } }] })
  if (url.includes('youtube/v3/videos')) return Response.json({ items: [{ statistics: { viewCount: '1200' } }] })
  return new Response('no', { status: 404 })
})

beforeEach(() => {
  mlStatus = 200
  fetchMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
  env = {
    RADAR_CACHE: new MemoryKV() as unknown as KVNamespace,
    RADAR_QUEUE: new MemoryKV() as unknown as KVNamespace,
    ALLOWED_ORIGINS: 'https://radar-emprende.pages.dev,http://localhost:5173',
    ML_CLIENT_ID: 'id', ML_CLIENT_SECRET: 's', DENUE_TOKEN: 'd', YOUTUBE_KEY: 'y',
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

test('cada búsqueda incrementa la cola', async () => {
  await call('velas')
  await call('velas', '2.2.2.2')
  expect(await env.RADAR_QUEUE.get('q:velas')).toBe('2')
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
