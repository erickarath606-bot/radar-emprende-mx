import type { Point } from '../data/types'

export interface PointFilter { min: number; max: number; minBusinesses: number }

/** Deja los puntos cuyo rango de ventas estimadas toca [min, max] y con suficientes negocios. */
export function filterPoints(points: Point[], f: PointFilter): Point[] {
  return points.filter((p) => {
    if (p.businesses < f.minBusinesses) return false
    if (p.salesMxnMin === null || p.salesMxnMax === null) return f.min <= 0
    return p.salesMxnMax >= f.min && p.salesMxnMin <= f.max
  })
}

export function salesCeiling(points: Point[]): number {
  return points.reduce((m, p) => Math.max(m, p.salesMxnMax ?? 0), 0)
}
