import { formatInt, formatRangeMXN } from '../lib/money'
import type { ProductReport } from '../data/types'

export function Kpis({ report }: { report: ProductReport }) {
  const yoy = report.trends?.yoy ?? null
  const m = report.marketplace
  const s = report.social
  return (
    <div className="kpis">
      {yoy !== null && (
        <div className="kpi">
          <b>{`${yoy > 0 ? '+' : ''}${Math.round(yoy)} %`}</b>
          <span>
            interés frente al año pasado{' '}
            <span className={yoy >= 0 ? 'up' : 'down'}>{yoy > 10 ? 'en subida' : yoy < -10 ? 'en bajada' : 'estable'}</span>
          </span>
        </div>
      )}
      {m && (
        <div className="kpi">
          <b>{formatInt(m.listings)}</b>
          <span>publicaciones activas en Mercado Libre</span>
        </div>
      )}
      {m && (
        <div className="kpi">
          <b>{formatRangeMXN(m.priceP25, m.priceP75)}</b>
          <span>rango de precio más común en línea</span>
        </div>
      )}
      {s && (
        <div className="kpi">
          <b>{formatInt(s.videos)}</b>
          <span>videos en YouTube México</span>
        </div>
      )}
    </div>
  )
}
