import { matchProfeco, type ProfecoIndex, type ProfecoProduct } from '../lib/profeco'
import type { Catalog, Explore, ProductReport } from './types'

const BASE = './data'

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(`${BASE}/${path}`)
    if (!r.ok) return null
    return (await r.json()) as T
  } catch {
    return null
  }
}

export const loadCatalog = () => getJson<Catalog>('catalog.json')
export const loadExplore = () => getJson<Explore>('explore.json')
export const loadProduct = (slug: string) =>
  /^[a-z0-9-]{1,80}$/.test(slug) ? getJson<ProductReport>(`products/${slug}.json`) : Promise.resolve(null)

let profecoIndex: Promise<ProfecoIndex | null> | null = null

/** Precios de Profeco para un término; null si el índice no cargó, lista vacía si Profeco no mide el producto. */
export async function loadProfeco(term: string): Promise<{ month: string; products: ProfecoProduct[] } | null> {
  profecoIndex ??= getJson<ProfecoIndex>('qqp/index.json')
  const index = await profecoIndex
  if (!index) {
    profecoIndex = null // reintenta en la próxima visita
    return null
  }
  const files = await Promise.all(matchProfeco(term, index.products).map((e) => getJson<ProfecoProduct>(`qqp/${e.s}.json`)))
  return { month: index.month, products: files.filter((f): f is ProfecoProduct => f !== null) }
}
