import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CompareChart } from '../components/CompareChart'
import { loadCatalog, loadProduct } from '../data/load'
import { useLoad } from '../data/useLoad'
import type { ProductReport } from '../data/types'
import { formatInt, formatRangeMXN } from '../lib/money'
import { stateName } from '../lib/states'
import { normalize } from '../data/search'
import type { Catalog } from '../data/types'

const MAX = 3
const SHOWN_WITHOUT_FILTER = 24
const SLUG = /^[a-z0-9-]{1,80}$/

function parseSlugs(raw: string | null): string[] {
  const all = (raw ?? '').split(',').map((s) => s.trim()).filter((s) => SLUG.test(s))
  return [...new Set(all)].slice(0, MAX)
}

const ROWS: { label: string; value: (r: ProductReport) => string }[] = [
  { label: 'Cambio del interés en un año', value: (r) => (r.trends?.yoy == null ? '—' : `${r.trends.yoy > 0 ? '+' : ''}${r.trends.yoy.toFixed(1)} %`) },
  { label: 'Publicaciones en Mercado Libre', value: (r) => (r.marketplace ? formatInt(r.marketplace.listings) : '—') },
  { label: 'Precio más común', value: (r) => (r.marketplace ? formatRangeMXN(r.marketplace.priceP25, r.marketplace.priceP75) : '—') },
  { label: 'Videos en YouTube', value: (r) => (r.social ? formatInt(r.social.videos) : '—') },
  { label: 'Estado con más oportunidad', value: (r) => (r.opportunity[0] ? `${stateName(r.opportunity[0].state)} (${Math.round(r.opportunity[0].score)})` : '—') },
]

function pickable(catalog: Catalog, slugs: string[], filter: string) {
  const q = normalize(filter)
  const chosen = catalog.products.filter((p) => slugs.includes(p.slug))
  const rest = catalog.products.filter((p) => !slugs.includes(p.slug))
  const matches = q
    ? rest.filter((p) => [p.name, ...p.synonyms].some((t) => normalize(t).includes(q)))
    : rest.slice(0, SHOWN_WITHOUT_FILTER)
  return { items: [...chosen, ...matches], hidden: q ? 0 : rest.length - matches.length }
}

export function Compare() {
  const [params, setParams] = useSearchParams()
  const slugs = parseSlugs(params.get('p'))
  const catalog = useLoad(loadCatalog, 'catalog')
  const reports = useLoad(async () => (await Promise.all(slugs.map(loadProduct))).filter((r): r is ProductReport => r !== null), `c:${slugs.join(',')}`)
  const list = reports.status === 'ready' ? reports.data : []
  const [filter, setFilter] = useState('')
  const pick = catalog.status === 'ready' ? pickable(catalog.data, slugs, filter) : null

  const toggle = (slug: string) => {
    const next = slugs.includes(slug) ? slugs.filter((s) => s !== slug) : [...slugs, slug].slice(0, MAX)
    setParams(next.length ? { p: next.join(',') } : {}, { replace: true })
  }

  return (
    <div className="stack">
      <h1>Comparar productos</h1>
      <p className="sub">Elige hasta {MAX}. La comparación se guarda en la dirección de la página para compartirla.</p>
      {pick && (
        <>
          <label className="field compare-filter">
            Buscar producto para comparar
            <input type="search" value={filter} maxLength={60} onChange={(e) => setFilter(e.target.value)} placeholder="Ej. tenis, café, velas" />
          </label>
          <div className="compare-pick" role="group" aria-label="Productos para comparar">
            {pick.items.map((p) => {
              const on = slugs.includes(p.slug)
              return (
                <button key={p.slug} type="button" className="chip" aria-pressed={on} disabled={!on && slugs.length >= MAX} onClick={() => toggle(p.slug)}>
                  {p.name}
                </button>
              )
            })}
          </div>
          {pick.items.length === slugs.length && filter && <p className="sub">Ningún producto del catálogo coincide con «{filter}».</p>}
          {pick.hidden > 0 && <p className="sub">Hay {pick.hidden} productos más; escribe arriba para encontrarlos.</p>}
        </>
      )}
      {slugs.length === 0 && <p>Elige un producto para empezar.</p>}
      {reports.status === 'loading' && slugs.length > 0 && <p aria-live="polite">Cargando datos…</p>}
      {list.length > 0 && (
        <>
          <section className="panel">
            <h2>Interés en Google por mes</h2>
            <CompareChart series={list.map((r) => ({ name: r.name, points: r.trends?.monthly ?? [] }))} />
          </section>
          <section className="panel table-scroll" aria-label="Tabla comparativa" tabIndex={0}>
            <table className="table">
              <caption className="sr-only">Comparación de productos</caption>
              <thead>
                <tr>
                  <th scope="col">Dato</th>
                  {list.map((r) => <th key={r.slug} scope="col"><Link to={`/p/${r.slug}`}>{r.name}</Link></th>)}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    {list.map((r) => <td key={r.slug}>{row.value(r)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
      {reports.status === 'ready' && list.length < slugs.length && (
        <p className="note">Algún producto elegido todavía no tiene datos y no aparece en la tabla.</p>
      )}
    </div>
  )
}
