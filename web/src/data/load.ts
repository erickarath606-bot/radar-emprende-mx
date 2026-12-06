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
