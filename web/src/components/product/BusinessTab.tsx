import { useId, useMemo, useState } from 'react'
import type { Business, ProductReport } from '../../data/types'
import { filterBusinesses, mapsUrl, shares, sizeGroups, stateShares, type Share } from '../../lib/businesses'
import { formatInt } from '../../lib/money'
import { STATES, stateName } from '../../lib/states'

const PAGE = 50

function ShareList({ items, label, name = (s) => s }: { items: Share[]; label: string; name?: (s: string) => string }) {
  return (
    <ul className="share-list" aria-label={label}>
      {items.map((s) => (
        <li key={s.label}>
          <span className="share-name">{name(s.label)}</span>
          <span className="share-bar" aria-hidden="true"><i style={{ width: `${s.pct}%` }} /></span>
          <span className="share-num">{s.count > 0 && s.pct === 0 ? 'menos de 0.1' : s.pct} % <small>({formatInt(s.count)})</small></span>
        </li>
      ))}
    </ul>
  )
}

/** Solo http(s): el sitio web viene del registro y no se confía en él. */
function safeWeb(raw: string): string | null {
  const s = raw.trim()
  if (!s || /\s/.test(s)) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

function BusinessRow({ b }: { b: Business }) {
  const web = safeWeb(b.web)
  return (
    <tr>
      <td><b>{b.name || 'Sin nombre'}</b><br /><small className="muted">{b.activity}</small></td>
      <td>{b.size || '—'}</td>
      <td>{b.city}, {stateName(b.state)}<br /><small className="muted">{b.address}</small></td>
      <td className="links-cell">
        <a href={mapsUrl(b)} target="_blank" rel="noopener noreferrer">Google Maps</a>
        {web && <a href={web} target="_blank" rel="noopener noreferrer nofollow">Sitio web</a>}
      </td>
    </tr>
  )
}

export function BusinessTab({ report }: { report: ProductReport }) {
  const id = useId()
  const b = report.businesses
  const [query, setQuery] = useState('')
  const [state, setState] = useState('')
  const [shown, setShown] = useState(PAGE)
  const list = useMemo(() => (b ? filterBusinesses(b.list, query, state) : []), [b, query, state])

  if (!b) {
    return (
      <p className="note">
        La lista de negocios sale del DENUE de INEGI, que no respondió en la última actualización para este producto.
        Cuando responda verás aquí cada negocio con su dirección, su tamaño y su ubicación en el mapa.
      </p>
    )
  }

  const m = report.marketplace
  const activities = Object.fromEntries(b.byActivity.map((a) => [a.name, a.count]))
  const states = report.competition ? stateShares(report.competition.byState, 8) : []

  return (
    <>
      <section className="panel">
        <h2>Quién lo vende</h2>
        <p className="sub">Cada fuente cuenta algo distinto, por eso no se suman entre sí.</p>
        <dl className="facts seller-mix">
          <dt>Negocios con local registrados (DENUE)</dt><dd>{formatInt(b.total)}</dd>
          <dt>Publicaciones en Mercado Libre</dt><dd>{m ? formatInt(m.listings) : 'Sin dato'}</dd>
          <dt>Videos en YouTube México</dt><dd>{report.social ? formatInt(report.social.videos) : 'Sin dato'}</dd>
          <dt>Tiendas en Instagram y TikTok</dt><dd>Sin datos públicos</dd>
        </dl>
        <p className="sub">Instagram y TikTok no publican cuántas tiendas hay; en la pestaña Redes puedes buscarlas.</p>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h2>Tamaño de los negocios</h2>
          <p className="sub">Porcentaje según personas que trabajan ahí</p>
          <ShareList items={sizeGroups(b.bySize)} label="Negocios por tamaño" />
        </section>
        <section className="panel">
          <h2>Qué tipo de negocio es</h2>
          <p className="sub">Las actividades más comunes, en porcentaje</p>
          <ShareList items={shares(activities)} label="Negocios por actividad" />
        </section>
      </div>

      {states.length > 0 && (
        <section className="panel">
          <h2>Estados con más negocios</h2>
          <p className="sub">Parte del total nacional de negocios encontrados</p>
          <ShareList items={states} label="Negocios por estado" name={stateName} />
        </section>
      )}

      <section className="panel" aria-labelledby={`${id}-t`}>
        <h2 id={`${id}-t`}>Negocios que lo venden o lo hacen</h2>
        <p className="sub">
          Muestra de {formatInt(b.list.length)} de {formatInt(b.total)} negocios, repartida entre estados. Fuente: DENUE de INEGI.
        </p>
        <div className="biz-filters">
          <div className="field">
            <label htmlFor={`${id}-q`}>Buscar por nombre, ciudad o actividad</label>
            <input id={`${id}-q`} type="search" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE) }} />
          </div>
          <div className="field">
            <label htmlFor={`${id}-st`}>Estado</label>
            <select id={`${id}-st`} value={state} onChange={(e) => { setState(e.target.value); setShown(PAGE) }}>
              <option value="">Todos</option>
              {STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
          </div>
        </div>
        <p className="sub" aria-live="polite">{formatInt(list.length)} negocios con estos filtros</p>
        {list.length > 0 && (
          <div className="table-scroll" role="region" aria-label="Lista de negocios" tabIndex={0}>
            <table className="table biz-table">
              <thead>
                <tr><th scope="col">Negocio</th><th scope="col">Tamaño</th><th scope="col">Dónde</th><th scope="col">Ver</th></tr>
              </thead>
              <tbody>
                {list.slice(0, shown).map((x, i) => <BusinessRow key={`${x.name}-${x.lat}-${x.lon}-${i}`} b={x} />)}
              </tbody>
            </table>
          </div>
        )}
        {list.length > shown && (
          <button type="button" className="btn secondary" onClick={() => setShown((n) => n + PAGE)}>
            Mostrar {formatInt(Math.min(PAGE, list.length - shown))} más
          </button>
        )}
      </section>
    </>
  )
}
