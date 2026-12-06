import type { Point } from '../data/types'
import { formatInt, formatRangeMXN } from '../lib/money'
import { stateName } from '../lib/states'

type Props = { points: Point[]; onSelect: (p: Point) => void; selected?: Point | null }

const MAX_ROWS = 40

function byWeight(a: Point, b: Point): number {
  return (b.salesMxnMax ?? -1) - (a.salesMxnMax ?? -1) || b.businesses - a.businesses
}

const plural = (n: number, one: string, many: string) => `${formatInt(n)} ${n === 1 ? one : many}`

export function PointList({ points, onSelect, selected = null }: Props) {
  if (!points.length) {
    return (
      <p className="point-empty">
        Ningún lugar cumple el filtro. Baja el mínimo de ventas o sube el máximo.
      </p>
    )
  }
  const rows = [...points].sort(byWeight).slice(0, MAX_ROWS)
  return (
    <>
      <ol className="point-list">
        {rows.map((p) => {
          const sales =
            p.salesMxnMin !== null && p.salesMxnMax !== null
              ? formatRangeMXN(p.salesMxnMin, p.salesMxnMax)
              : 'Sin ventas en línea registradas'
          const isActive = selected?.name === p.name && selected?.state === p.state
          return (
            <li key={`${p.state}-${p.municipality}-${p.name}`}>
              <button type="button" aria-pressed={isActive} onClick={() => onSelect(p)}>
                <strong>{p.name}</strong>
                <small>
                  {p.municipality !== p.name ? `${p.municipality}, ` : ''}
                  {stateName(p.state)}
                </small>
                <span className="point-sales">{sales}</span>
                <span className="point-biz">{plural(p.businesses, 'negocio', 'negocios')}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {points.length > MAX_ROWS && (
        <p className="point-more">Se muestran los {MAX_ROWS} lugares con más ventas de {formatInt(points.length)}.</p>
      )}
    </>
  )
}
