import { useId, useMemo, useState } from 'react'
import type { Business, ProductReport } from '../../data/types'
import { filterBusinesses, mailUrl, mapsUrl, safeWeb, telUrl } from '../../lib/businesses'
import { formatInt } from '../../lib/money'
import { STATES, stateName } from '../../lib/states'

const SEARCHES = [
  { name: 'Alibaba', url: (q: string) => `https://www.alibaba.com/trade/search?SearchText=${encodeURIComponent(q)}` },
  { name: 'Mercado Libre (mayoreo)', url: (q: string) => `https://listado.mercadolibre.com.mx/${encodeURIComponent(`${q} mayoreo`.trim().replace(/\s+/g, '-'))}` },
  { name: 'Google', url: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`proveedores de ${q} en México`)}` },
]

function SupplierRow({ b }: { b: Business }) {
  const tel = telUrl(b.phone)
  const mail = mailUrl(b.email)
  const web = safeWeb(b.web)
  return (
    <tr>
      <td><b>{b.name || 'Sin nombre'}</b><br /><small className="muted">{b.activity}</small></td>
      <td className="links-cell">
        {tel && <a href={tel}>Llamar {tel.slice(4)}</a>}
        {mail && <a href={mail}>Correo {mail.slice(7)}</a>}
        {web && <a href={web} target="_blank" rel="noopener noreferrer nofollow">Sitio web</a>}
        <a href={mapsUrl(b)} target="_blank" rel="noopener noreferrer">Google Maps</a>
      </td>
      <td>{b.city}, {stateName(b.state)}<br /><small className="muted">{b.address}</small></td>
    </tr>
  )
}

function MoreSuppliers({ name }: { name: string }) {
  return (
    <section className="panel">
      <h2>Busca más proveedores</h2>
      <p className="sub">Abre la búsqueda de «{name}» en cada sitio. Pide muestra y factura antes de comprar en volumen.</p>
      <ul className="links" aria-label="Buscar más proveedores">
        {SEARCHES.map((s) => (
          <li key={s.name}><a className="chip" href={s.url(name)} target="_blank" rel="noopener noreferrer">{s.name}</a></li>
        ))}
      </ul>
    </section>
  )
}

export function SupplierTab({ report }: { report: ProductReport }) {
  const id = useId()
  const s = report.businesses?.suppliers
  const [query, setQuery] = useState('')
  const [state, setState] = useState('')
  const list = useMemo(() => (s ? filterBusinesses(s.list, query, state) : []), [s, query, state])

  if (!s) {
    return (
      <>
        <p className="note">
          Los proveedores registrados salen del DENUE de INEGI, que no los trae todavía para este producto.
          Mientras, puedes buscarlos en los sitios de abajo.
        </p>
        <MoreSuppliers name={report.name} />
      </>
    )
  }

  return (
    <>
      <section className="panel" aria-labelledby={`${id}-t`}>
        <h2 id={`${id}-t`}>Mayoristas y fabricantes registrados</h2>
        <p className="sub">
          {formatInt(s.total)} negocios que venden al por mayor, fabrican o producen algo relacionado con «{report.name}».
          Solo aparecen los que el DENUE registró con ese nombre o actividad, así que puede haber más.
        </p>
        {s.list.length > 0 && (
          <div className="biz-filters">
            <div className="field">
              <label htmlFor={`${id}-q`}>Buscar proveedor</label>
              <input id={`${id}-q`} type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor={`${id}-st`}>Estado</label>
              <select id={`${id}-st`} value={state} onChange={(e) => setState(e.target.value)}>
                <option value="">Todos</option>
                {STATES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
              </select>
            </div>
          </div>
        )}
        <p className="sub" aria-live="polite">{formatInt(list.length)} de {formatInt(s.list.length)} con dirección en el mapa</p>
        {list.length > 0 && (
          <div className="table-scroll" role="region" aria-label="Lista de proveedores" tabIndex={0}>
            <table className="table biz-table">
              <thead><tr><th scope="col">Proveedor</th><th scope="col">Contacto</th><th scope="col">Dónde</th></tr></thead>
              <tbody>
                {list.map((x, i) => <SupplierRow key={`${x.name}-${x.lat}-${x.lon}-${i}`} b={x} />)}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <MoreSuppliers name={report.name} />
    </>
  )
}
