import { useMemo, useState } from 'react'
import type { Point, ProductReport } from '../../data/types'
import { formatInt, formatRangeMXN } from '../../lib/money'
import { filterPoints, salesCeiling, type PointFilter } from '../../lib/points'
import { stateName } from '../../lib/states'
import { Kpis } from '../Kpis'
import { OpportunityList } from '../OpportunityList'
import { PointList } from '../PointList'
import { PointMap } from '../PointMap'
import { SalesFilter } from '../SalesFilter'
import { TileMap } from '../TileMap'
import { TrendChart } from '../TrendChart'
import { Calculator } from './Calculator'
import { loadProfeco } from '../../data/load'
import { useLoad } from '../../data/useLoad'

type P = { report: ProductReport }

function Missing({ what }: { what: string }) {
  return <p className="note">{what} no respondió en la última actualización. Esta parte aparecerá cuando vuelva.</p>
}

export function SummaryTab({ report }: P) {
  const lower = report.name.toLowerCase()
  return (
    <>
      <Kpis report={report} />
      <div className="grid-2">
        <section className="panel">
          <h2>Interés en Google por mes</h2>
          <p className="sub">0 a 100, últimos 5 años en México</p>
          <TrendChart points={report.trends?.monthly ?? []} label={`Interés mensual por ${lower} en Google`} />
        </section>
        <section className="panel">
          <h2>Dónde hay más oportunidad</h2>
          <p className="sub">Índice de 0 a 100 por estado</p>
          {report.opportunity.length ? <OpportunityList items={report.opportunity} /> : <p className="sub">Se calcula cuando haya interés de búsqueda.</p>}
        </section>
      </div>
    </>
  )
}

export function MapTab({ report }: P) {
  const points = useMemo(() => report.points ?? [], [report.points])
  const businesses = useMemo(() => report.businesses?.list ?? [], [report.businesses])
  const ceiling = useMemo(() => salesCeiling(points), [points])
  const [filter, setFilter] = useState<PointFilter>({ min: 0, max: ceiling, minBusinesses: 0 })
  const [selected, setSelected] = useState<Point | null>(null)
  const shown = useMemo(() => filterPoints(points, filter), [points, filter])
  const lower = report.name.toLowerCase()

  return (
    <>
      <section className="panel">
        <h2>Dónde se vende en México</h2>
        <p className="sub">
          Puntos oscuros: cada negocio registrado en el DENUE, en su ubicación real; tócalo para ver su dirección.
          Círculos de color: ciudades con ventas en línea estimadas (vendedores de Mercado Libre × vendidos × precio). Son rangos
          aproximados, no ventas exactas.
        </p>
        {points.length === 0 && businesses.length === 0 ? (
          <p className="note">
            Aún no hay lugares para {lower}: se necesitan datos de Mercado Libre o del DENUE, que no respondieron en la
            última actualización. Abajo está el interés por estado.
          </p>
        ) : (
          <div className={points.length ? 'point-layout' : undefined}>
            <PointMap points={shown} selected={selected} onSelect={setSelected} businesses={businesses} />
            {points.length > 0 && (
              <div>
                <SalesFilter value={filter} ceiling={ceiling} shown={shown.length} total={points.length} onChange={setFilter} />
                <PointList points={shown} selected={selected} onSelect={setSelected} />
              </div>
            )}
          </div>
        )}
      </section>
      {report.trends && (
        <section className="panel">
          <h2>Interés por estado</h2>
          <TileMap values={report.trends.byState} label={`Interés por ${lower} en Google, por estado`} />
        </section>
      )}
    </>
  )
}

// Estas tiendas no dan datos por API pública: se abre su búsqueda con el producto.
const STORES = [
  { name: 'Mercado Libre', url: (q: string) => `https://listado.mercadolibre.com.mx/${encodeURIComponent(q.trim().replace(/\s+/g, '-'))}` },
  { name: 'Amazon México', url: (q: string) => `https://www.amazon.com.mx/s?k=${encodeURIComponent(q)}` },
  { name: 'Walmart', url: (q: string) => `https://www.walmart.com.mx/search?q=${encodeURIComponent(q)}` },
  { name: 'Liverpool', url: (q: string) => `https://www.liverpool.com.mx/tienda?s=${encodeURIComponent(q)}` },
  { name: 'Temu', url: (q: string) => `https://www.temu.com/mx/search_result.html?search_key=${encodeURIComponent(q)}` },
  { name: 'Etsy', url: (q: string) => `https://www.etsy.com/mx/search?q=${encodeURIComponent(q)}` },
  { name: 'Facebook Marketplace', url: (q: string) => `https://www.facebook.com/marketplace/search/?query=${encodeURIComponent(q)}` },
  { name: 'TikTok Shop', url: (q: string) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}` },
]

function OtherStores({ name }: { name: string }) {
  return (
    <section className="panel">
      <h2>Búscalo en otras tiendas en línea</h2>
      <p className="sub">Estas tiendas no publican sus cifras; cada enlace abre su búsqueda para que compares precios y vendedores.</p>
      <ul className="links" aria-label="Tiendas en línea">
        {STORES.map((s) => (
          <li key={s.name}><a className="chip" href={s.url(name)} target="_blank" rel="noopener noreferrer">{s.name}</a></li>
        ))}
      </ul>
    </section>
  )
}

export function OnlineTab({ report }: P) {
  return (
    <>
      <MarketplacePanels report={report} />
      <OtherStores name={report.name} />
    </>
  )
}

function MarketplacePanels({ report }: P) {
  const m = report.marketplace
  if (!m && report.missing.includes('Mercado Libre')) return <Missing what="Mercado Libre" />
  if (!m) return <p className="note">Mercado Libre no tiene publicaciones en pesos (MXN) para este producto. Puede ser una buena señal de hueco, o que se vende con otro nombre.</p>
  return (
    <div className="grid-2">
      <section className="panel">
        <h2>Mercado Libre México</h2>
        <dl className="facts">
          <dt>Publicaciones activas</dt><dd>{formatInt(m.listings)}</dd>
          <dt>Precio más común</dt><dd>{formatRangeMXN(m.priceP25, m.priceP75)}</dd>
          <dt>Rangos de vendidos más vistos</dt><dd>{m.soldRanges.length ? m.soldRanges.join(', ') : 'Sin dato'}</dd>
        </dl>
        <p className="sub">El precio más común es el rango entre el 25 % y el 75 % de las publicaciones.</p>
      </section>
      <section className="panel">
        <h2>Dónde están los vendedores</h2>
        <TileMap values={m.sellersByState} label="Vendedores de Mercado Libre por estado" />
      </section>
    </div>
  )
}

export function CompetitionTab({ report }: P) {
  const c = report.competition
  if (!c) return <Missing what="El DENUE de INEGI" />
  const per100k = Object.fromEntries(
    Object.entries(c.byState).filter(([, v]) => v.per100k !== null).map(([k, v]) => [k, v.per100k as number]),
  )
  const rows = Object.entries(c.byState).sort((a, b) => (b[1].count ?? -1) - (a[1].count ?? -1))
  return (
    <div className="grid-2">
      <section className="panel">
        <h2>Negocios por cada 100 mil habitantes</h2>
        <TileMap values={per100k} label="Negocios registrados por cada 100 mil habitantes, por estado" format={(v) => v.toFixed(1)} />
      </section>
      <section className="panel">
        <h2>Negocios registrados</h2>
        <div className="table-scroll" role="region" aria-label="Negocios registrados por estado" tabIndex={0}>
          <table className="table">
            <thead><tr><th scope="col">Estado</th><th scope="col" className="num">Negocios</th><th scope="col" className="num">Por 100 mil hab.</th></tr></thead>
            <tbody>
              {rows.map(([st, v]) => (
                <tr key={st}><td>{stateName(st)}</td><td className="num">{v.count === null ? '—' : formatInt(v.count)}</td><td className="num">{v.per100k === null ? '—' : v.per100k.toFixed(1)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

const SOCIAL = [
  { name: 'TikTok', url: (q: string) => `https://www.tiktok.com/search?q=${q}` },
  { name: 'Instagram', url: (q: string) => `https://www.instagram.com/explore/search/keyword/?q=${q}` },
  { name: 'YouTube', url: (q: string) => `https://www.youtube.com/results?search_query=${q}` },
  { name: 'Centro Creativo de TikTok (tendencias)', url: () => 'https://ads.tiktok.com/business/creativecenter/inspiration/popular/hashtag/pc/es' },
]

export function SocialTab({ report }: P) {
  const s = report.social
  const q = encodeURIComponent(report.name)
  return (
    <div className="grid-2">
      <section className="panel">
        <h2>YouTube México</h2>
        {s ? (
          <dl className="facts">
            <dt>Videos recientes</dt><dd>{formatInt(s.videos)}</dd>
            <dt>Vistas sumadas</dt><dd>{formatInt(s.views)}</dd>
          </dl>
        ) : (
          <Missing what="YouTube" />
        )}
        <p className="sub">TikTok e Instagram no dan datos por API pública; abre la búsqueda directo en cada red.</p>
      </section>
      <section className="panel">
        <h2>Búscalo en redes</h2>
        <ul className="links">
          {SOCIAL.map((n) => (
            <li key={n.name}>
              <a className="chip" href={n.url(q)} target="_blank" rel="noopener noreferrer">{n.name}</a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export function OpportunityTab({ report }: P) {
  const m = report.marketplace
  const profeco = useLoad(() => loadProfeco(report.name), `profeco:${report.name}`)
  // Sin Mercado Libre, el precio típico de la presentación más medida por Profeco.
  const shelf = profeco.status === 'ready' ? profeco.data.products[0]?.items[0]?.median : undefined
  const price = m ? Math.round((m.priceP25 + m.priceP75) / 2) : shelf ? Math.round(shelf) : null
  const priceSource = m ? 'Precargado con el precio típico en Mercado Libre.' : 'Precargado con el precio típico en tiendas según Profeco.'
  return (
    <div className="grid-2">
      <section className="panel">
        <h2>Índice de oportunidad por estado</h2>
        <p className="sub">Cómo se calcula: página «Cómo leemos los datos».</p>
        {report.opportunity.length ? <OpportunityList items={report.opportunity} limit={32} /> : <p className="sub">Se calcula cuando haya interés de búsqueda.</p>}
      </section>
      <Calculator key={price ?? 'sin-precio'} suggestedPrice={price} priceSource={priceSource} typicalLow={m?.priceP25 ?? null} typicalHigh={m?.priceP75 ?? null} />
    </div>
  )
}
