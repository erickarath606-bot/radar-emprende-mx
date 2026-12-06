/** Contrato de datos entre el pipeline (pipeline/src/radar/build.py) y el sitio. */
export type StateCode = string

export type Reason =
  | 'hueco_real'
  | 'sin_demanda'
  | 'bajo_poder_compra'
  | 'poblacion_chica'
  | 'brecha_digital'
  | 'mucha_competencia'
  | 'mercado_normal'
  | 'sin_datos_competencia'

export interface Source { name: string; url: string; date: string }

export interface Point {
  name: string
  municipality: string
  state: StateCode
  lat: number
  lon: number
  businesses: number
  sellers: number
  salesMxnMin: number | null
  salesMxnMax: number | null
}

export interface ProductReport {
  slug: string
  name: string
  updated: string
  partial: boolean
  trends: { monthly: { date: string; value: number }[]; byState: Record<StateCode, number>; yoy: number | null } | null
  marketplace: {
    listings: number
    priceP25: number
    priceP75: number
    soldRanges: string[]
    sellersByState: Record<StateCode, number>
  } | null
  competition: { byState: Record<StateCode, { count: number | null; per100k: number | null }> } | null
  social: { videos: number; views: number } | null
  opportunity: { state: StateCode; score: number; reason: Reason }[]
  points: Point[] | null
  sources: Source[]
  missing: string[]
}

export interface CatalogEntry {
  slug: string
  name: string
  synonyms: string[]
  category: string
  trend: 'sube' | 'baja' | 'estable' | null
}

export interface Catalog { updated: string; products: CatalogEntry[] }

export interface Explore {
  updated: string
  rising: { slug: string; name: string; yoy: number }[]
  byState: Record<StateCode, { slug: string; name: string; score: number }[]>
}
