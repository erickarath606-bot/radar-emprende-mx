import { useState } from 'react'
import { fetchShopping, liveUrl, type Shopping } from '../../data/live'
import type { ProductReport } from '../../data/types'
import { loadProfeco } from '../../data/load'
import { useLoad } from '../../data/useLoad'
import { formatInt, formatMXN } from '../../lib/money'
import { monthLabel, type ProfecoProduct } from '../../lib/profeco'

const SOURCE = 'https://datos.profeco.gob.mx/'

function ProductPrices({ p }: { p: ProfecoProduct }) {
  return (
    <section className="panel">
      <h3>{p.producto}</h3>
      <p className="sub">Profeco lo clasifica como «{p.categoria}». Revisa que sea lo mismo que quieres vender.</p>
      <div className="table-scroll" role="region" aria-label={`Precios de ${p.producto}`} tabIndex={0}>
        <table className="table biz-table">
          <thead>
            <tr>
              <th scope="col">Presentación</th>
              <th scope="col" className="num">Precio típico</th>
              <th scope="col">Rango</th>
              <th scope="col" className="num">Central de abasto</th>
              <th scope="col">Más barato en</th>
            </tr>
          </thead>
          <tbody>
            {p.items.map((it) => (
              <tr key={`${it.presentacion}-${it.marca}`}>
                <td>
                  {it.presentacion}
                  <br />
                  <small className="muted">{it.marca && it.marca !== 'S/M' ? `${it.marca} · ` : ''}{formatInt(it.n)} precios</small>
                </td>
                <td className="num"><b>{formatMXN(it.median)}</b></td>
                <td>{formatMXN(it.min)} a {formatMXN(it.max)}</td>
                <td className="num">{it.abasto === null ? '—' : formatMXN(it.abasto)}</td>
                <td>{it.cheapest.length ? it.cheapest.map((c) => `${c.chain}: ${formatMXN(c.median)}`).join(', ') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

type ShopState = { status: 'idle' | 'loading' } | { status: 'done'; data: Shopping | null; error: string }

function OnlinePrices({ name }: { name: string }) {
  const [state, setState] = useState<ShopState>({ status: 'idle' })
  const load = async () => {
    setState({ status: 'loading' })
    setState({ status: 'done', ...(await fetchShopping(name)) })
  }
  return (
    <section className="panel">
      <h2>Precios en tiendas en línea</h2>
      <p className="sub">
        Google Shopping junta precios de Amazon, Liverpool, Walmart y tiendas pequeñas. El sitio tiene 240 búsquedas gratis
        al mes para todos, y cada resultado se guarda 30 días.
      </p>
      {state.status === 'idle' && (
        <button type="button" className="btn secondary" onClick={load}>Ver precios en tiendas en línea</button>
      )}
      {state.status === 'loading' && <p className="sub" aria-live="polite">Buscando en Google Shopping…</p>}
      {state.status === 'done' && state.error && <p className="note">{state.error}</p>}
      {state.status === 'done' && state.data && state.data.items.length === 0 && (
        <p className="note">Google Shopping no encontró precios para «{name}».</p>
      )}
      {state.status === 'done' && state.data && state.data.items.length > 0 && <ShopList s={state.data} />}
    </section>
  )
}

function ShopList({ s }: { s: Shopping }) {
  return (
    <>
      <dl className="facts">
        <dt>Precio típico</dt><dd>{s.priceMedian === undefined ? '—' : formatMXN(s.priceMedian)}</dd>
        <dt>Precio más común</dt><dd>{s.priceP25 === undefined || s.priceP75 === undefined ? '—' : `${formatMXN(s.priceP25)} a ${formatMXN(s.priceP75)}`}</dd>
        <dt>Tiendas distintas</dt><dd>{formatInt(s.stores)}</dd>
      </dl>
      <div className="table-scroll" role="region" aria-label="Precios en tiendas en línea" tabIndex={0}>
        <table className="table">
          <thead><tr><th scope="col">Producto y tienda</th><th scope="col" className="num">Precio</th></tr></thead>
          <tbody>
            {s.items.map((it, i) => (
              <tr key={`${it.store}-${it.price}-${i}`}>
                <td className="wrap">
                  {it.title}<br />
                  <small>{it.link ? <a href={it.link} target="_blank" rel="noopener noreferrer nofollow">{it.store || 'Ver tienda'}</a> : it.store}</small>
                </td>
                <td className="num">{formatMXN(it.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

export function PriceTab({ report }: { report: ProductReport }) {
  const state = useLoad(() => loadProfeco(report.name), `profeco:${report.name}`)
  if (state.status === 'loading') return <p className="sub" aria-live="polite">Buscando precios…</p>
  if (state.status === 'missing') return <p className="note">Los precios de Profeco no cargaron. Vuelve a intentarlo en un momento.</p>
  const { month, products } = state.data
  return (
    <>
      <section className="panel">
        <h2>Precios en tiendas</h2>
        <p className="sub">
          Lo que cobran al público supermercados, farmacias, mercados y centrales de abasto de todo México, según Profeco
          ({monthLabel(month)}). La central de abasto es lo más cercano al precio de mayoreo.{' '}
          <a href={SOURCE} target="_blank" rel="noopener noreferrer">Datos abiertos de Profeco</a>
        </p>
        {products.length === 0 && (
          <p className="note">
            Profeco no mide «{report.name}». Mide sobre todo alimentos, bebidas, artículos de higiene y limpieza, medicinas,
            útiles escolares y electrónicos. Para saber a cuánto lo venden al mayoreo, llama a los negocios de la pestaña Proveedores.
          </p>
        )}
      </section>
      {products.map((p) => <ProductPrices key={p.producto} p={p} />)}
      {liveUrl() && <OnlinePrices name={report.name} />}
    </>
  )
}
