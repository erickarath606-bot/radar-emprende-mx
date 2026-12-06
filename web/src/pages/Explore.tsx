import { Link, useNavigate, useParams } from 'react-router-dom'
import { loadExplore } from '../data/load'
import { useLoad } from '../data/useLoad'
import { STATES, stateName } from '../lib/states'

const TOP = 5

function signed(n: number): string {
  return `${n > 0 ? '+' : ''}${n.toFixed(1)} %`
}

export function Explore() {
  const { estado = '' } = useParams()
  const navigate = useNavigate()
  const explore = useLoad(loadExplore, 'explore')
  const code = STATES.some((s) => s.code === estado) ? estado : ''
  const data = explore.status === 'ready' ? explore.data : null
  const top = code && data ? (data.byState[code] ?? []).slice(0, TOP) : []

  return (
    <div className="stack">
      <h1>Explorar</h1>
      <div className="grid-2">
        <section className="panel">
          <h2>Subiendo este año</h2>
          <p className="sub">Cambio del interés en Google: últimas 52 semanas contra las 52 anteriores.</p>
          {explore.status === 'loading' && <p>Cargando…</p>}
          {explore.status === 'missing' && <p>No pudimos cargar la lista. Recarga la página en un momento.</p>}
          {data && (
            <ol className="rank">
              {data.rising.map((r) => (
                <li key={r.slug}>
                  <Link className="place" to={`/p/${r.slug}`}>{r.name}</Link>
                  <span className={r.yoy >= 0 ? 'up' : 'down'}>{signed(r.yoy)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="panel">
          <label className="field">
            <span>Estado</span>
            <select value={code} onChange={(e) => navigate(e.target.value ? `/explorar/${e.target.value}` : '/explorar')}>
              <option value="">Elige un estado</option>
              {STATES.map((s) => (
                <option key={s.code} value={s.code}>{s.name}</option>
              ))}
            </select>
          </label>
          {!code && <p className="sub">Elige un estado para ver los {TOP} productos con más oportunidad ahí.</p>}
          {code && (
            <>
              <h2>Más oportunidad en {stateName(code)}</h2>
              {top.length === 0 && data && <p>Todavía no hay productos analizados para este estado.</p>}
              <ol className="rank">
                {top.map((t) => (
                  <li key={t.slug}>
                    <Link className="place" to={`/p/${t.slug}`}>{t.name}</Link>
                    <span className="score" aria-label={`Índice ${Math.round(t.score)} de 100`}>{Math.round(t.score)}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
