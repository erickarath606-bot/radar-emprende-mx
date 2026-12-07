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
    </>
  )
}
