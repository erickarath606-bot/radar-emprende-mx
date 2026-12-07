import { quantile } from './sources'

const SERP = 'https://serpapi.com/search.json'
const MAX_ITEMS = 20
const TIMEOUT_MS = 15_000

export interface ShopItem { title: string; price: number; store: string; link: string | null }
export interface Shopping { items: ShopItem[]; stores: number; priceP25: number; priceMedian: number; priceP75: number }

type SerpItem = { title?: string; extracted_price?: number; source?: string; link?: string; product_link?: string }

/** Solo http(s): los enlaces vienen de tiendas que no controlamos. */
function safeLink(raw: string | undefined): string | null {
  try {
    const u = new URL(raw ?? '')
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

const round = (n: number) => Math.round(n * 100) / 100

/** Precios de Google Shopping México (vía SerpApi) para un término; null si no hubo resultados con precio. */
export async function googleShopping(term: string, key: string): Promise<Shopping | null> {
  const url = `${SERP}?${new URLSearchParams({ engine: 'google_shopping', q: term, gl: 'mx', hl: 'es', google_domain: 'google.com.mx', api_key: key })}`
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const body = (await r.json()) as { shopping_results?: SerpItem[] }
  const items = (body.shopping_results ?? [])
    .filter((i) => typeof i.extracted_price === 'number' && i.extracted_price > 0)
    .map((i) => ({ title: (i.title ?? '').trim(), price: i.extracted_price as number, store: (i.source ?? '').trim(), link: safeLink(i.link ?? i.product_link) }))
    .filter((i, n, all) => all.findIndex((j) => j.title === i.title && j.store === i.store && j.price === i.price) === n) // Google repite la misma oferta
    .sort((a, b) => a.price - b.price)
    .slice(0, MAX_ITEMS)
  if (!items.length) return null
  const prices = items.map((i) => i.price)
  return {
    items,
    stores: new Set(items.map((i) => i.store)).size,
    priceP25: round(quantile(prices, 0.25)),
    priceMedian: round(quantile(prices, 0.5)),
    priceP75: round(quantile(prices, 0.75)),
  }
}
