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

/** Un negocio registrado en el DENUE (INEGI); dirección y coordenadas son las públicas del directorio. */
export interface Business {
  name: string
  activity: string
  size: string
  address: string
  city: string
  state: StateCode
  lat: number
  lon: number
  web: string
  /** Teléfono y correo tal como los publica el DENUE (pueden venir vacíos). */
  phone?: string
  email?: string
}

export interface Businesses {
  /** Todos los negocios encontrados (hasta 1 000 por estado); `list` es una muestra repartida entre estados. */
  total: number
  list: Business[]
  bySize: Record<string, number>
  byActivity: { name: string; count: number }[]
  /** Mayoristas y fabricantes: el total cuenta todos; `list` solo los que tienen coordenadas. */
  suppliers?: { total: number; list: Business[] }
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
  /** Falta en los reportes generados antes de que existiera. */
  businesses?: Businesses | null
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
