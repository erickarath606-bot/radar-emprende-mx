import type { ProductReport } from './types'

export type LiveResult = { report: ProductReport | null; error: string }

const MAX_QUERY = 60
const TIMEOUT_MS = 25_000

/** URL del Worker de búsqueda en vivo; vacía si el sitio se publicó sin él. */
export function liveUrl(): string {
  return (import.meta.env.VITE_LIVE_URL ?? '').replace(/\/+$/, '')
}

/** Pide al Worker un reporte parcial para un término fuera del catálogo. */
export async function fetchLive(q: string): Promise<LiveResult> {
  const base = liveUrl()
  const term = q.trim().slice(0, MAX_QUERY)
  if (!base || !term) return { report: null, error: '' }
  try {
    const r = await fetch(`${base}/api/live?q=${encodeURIComponent(term)}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const body: unknown = await r.json()
    if (!r.ok) {
      const msg = typeof body === 'object' && body && 'error' in body ? String((body as { error: unknown }).error) : ''
      return { report: null, error: msg || 'La búsqueda en vivo no respondió. Intenta de nuevo en unos minutos.' }
    }
    return { report: body as ProductReport, error: '' }
  } catch {
    return { report: null, error: 'La búsqueda en vivo no respondió. Intenta de nuevo en unos minutos.' }
  }
}

export interface ShopItem { title: string; price: number; store: string; link: string | null }
export interface Shopping { items: ShopItem[]; stores: number; priceP25?: number; priceMedian?: number; priceP75?: number }

/** Precios de Google Shopping México que guarda el Worker; error con el motivo si no se pudo. */
export async function fetchShopping(q: string): Promise<{ data: Shopping | null; error: string }> {
  const fail = 'Los precios en línea no respondieron. Intenta de nuevo en unos minutos.'
  const base = liveUrl()
  const term = q.trim().slice(0, MAX_QUERY)
  if (!base || !term) return { data: null, error: fail }
  try {
    const r = await fetch(`${base}/api/shopping?q=${encodeURIComponent(term)}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const body: unknown = await r.json()
    if (!r.ok) {
      const msg = typeof body === 'object' && body && 'error' in body ? String((body as { error: unknown }).error) : ''
      return { data: null, error: msg || fail }
    }
    return { data: body as Shopping, error: '' }
  } catch {
    return { data: null, error: fail }
  }
}
