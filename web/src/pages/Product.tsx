import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { SourceNote } from '../components/SourceNote'
import { Tabs } from '../components/Tabs'
import { CompetitionTab, MapTab, OnlineTab, OpportunityTab, SocialTab, SummaryTab } from '../components/product/panels'
import { fetchLive, type LiveResult } from '../data/live'
import { loadCatalog, loadProduct } from '../data/load'
import { searchCatalog, slugify } from '../data/search'
import { useLoad } from '../data/useLoad'
import type { Catalog, ProductReport } from '../data/types'
import { downloadCsv, reportToCsv } from '../lib/csv'
import { loadFavs, toggleFav } from '../lib/favs'

const TABS = [
  { id: 'resumen', label: 'Resumen', Panel: SummaryTab },
  { id: 'mapa', label: 'Mapa', Panel: MapTab },
  { id: 'en-linea', label: 'En línea', Panel: OnlineTab },
  { id: 'competencia', label: 'Competencia', Panel: CompetitionTab },
  { id: 'redes', label: 'Redes', Panel: SocialTab },
  { id: 'oportunidad', label: 'Oportunidad', Panel: OpportunityTab },
]

const MAX_QUERY = 60

/** Primero el catálogo publicado; si es una búsqueda libre y no está, se pide al Worker. */
async function loadReport(slug: string, freeQuery: string): Promise<LiveResult> {
  const stored = await loadProduct(slug)
  if (stored || !freeQuery) return { report: stored, error: '' }
  return fetchLive(freeQuery)
}

function isEmpty(r: ProductReport): boolean {
  return !r.trends && !r.marketplace && !r.competition && !r.social && !r.points?.length && r.opportunity.length === 0
}

export function Product() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const query = (params.get('q') ?? '').slice(0, MAX_QUERY)
  const isFree = params.get('libre') === '1'
  const result = useLoad(() => loadReport(slug, isFree ? query : ''), `p:${slug}:${isFree ? query : ''}`)
  const catalog = useLoad(loadCatalog, 'catalog')

  if (result.status === 'loading') {
    return <p className="ficha" aria-live="polite">{isFree ? 'Consultando las fuentes en vivo; tarda unos segundos…' : 'Cargando datos…'}</p>
  }
  const cat = catalog.status === 'ready' ? catalog.data : null
  const { report, error } = result.status === 'ready' ? result.data : { report: null, error: '' }
  if (!report || isEmpty(report)) {
    const name = report?.name ?? (query || slug.replace(/-/g, ' '))
    return <Empty name={name} catalog={cat} error={error} />
  }
  return <Ficha key={slug} report={report} />
}

function Ficha({ report }: { report: ProductReport }) {
  const [params, setParams] = useSearchParams()
  const [favs, setFavs] = useState(loadFavs)
  const tab = TABS.find((t) => t.id === params.get('tab')) ?? TABS[0]
  const corrected = (params.get('de') ?? '').slice(0, MAX_QUERY)
  const saved = favs.includes(report.slug)

  const selectTab = (id: string) => {
    const next = new URLSearchParams(params)
    if (id === TABS[0].id) next.delete('tab')
    else next.set('tab', id)
    setParams(next, { replace: true })
  }

  return (
    <article className="ficha">
      {corrected && (
        <p className="banner">
          Mostrando resultados de «{report.name}». Buscaste «{corrected}».{' '}
          <Link to={`/p/${slugify(corrected) || 'x'}?libre=1&q=${encodeURIComponent(corrected)}`}>Buscar «{corrected}» tal cual</Link>
        </p>
      )}
      {report.partial && (
        <p className="banner">El interés de búsqueda y el Índice de Oportunidad estarán listos mañana. Lo demás ya está al día.</p>
      )}
      {report.missing.length > 0 && (
        <p className="banner">No respondieron en la última actualización: {report.missing.join(', ')}. Esas cifras no aparecen.</p>
      )}
      <header className="ficha-head">
        <h1>{report.name}</h1>
        <div className="ficha-actions">
          <button type="button" className="btn" aria-pressed={saved} onClick={() => setFavs(toggleFav(report.slug))}>
            {saved ? 'Guardado' : 'Guardar'}
          </button>
          <button type="button" className="btn" onClick={() => downloadCsv(`${report.slug}.csv`, reportToCsv(report))}>
            Descargar CSV
          </button>
          <Link className="btn" to={`/comparar?p=${report.slug}`}>Comparar</Link>
        </div>
      </header>
      <Tabs tabs={TABS} active={tab.id} onChange={selectTab} label={`Secciones de ${report.name}`} />
      <div className="stack" role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} tabIndex={0}>
        <tab.Panel report={report} />
      </div>
      <SourceNote sources={report.sources} extra={`Actualizado el ${report.updated}. Montos en pesos mexicanos (MXN).`} />
    </article>
  )
}

function Empty({ name, catalog, error = '' }: { name: string; catalog: Catalog | null; error?: string }) {
  const found = catalog ? searchCatalog(name, catalog, 3) : []
  const rest = (catalog?.products ?? [])
    .filter((p) => !found.some((f) => f.slug === p.slug))
    .sort((a, b) => Number(b.trend === 'sube') - Number(a.trend === 'sube'))
  const picks = [...found, ...rest].slice(0, 3)
  return (
    <section className="empty">
      <h1>No encontramos datos de «{name}»</h1>
      {error && <p className="banner" role="alert">{error}</p>}
      <p>
        Todavía no está en el catálogo o las fuentes no devolvieron nada. Prueba con un nombre más común o con uno de
        estos productos:
      </p>
      {picks.length > 0 && (
        <ul className="chips" aria-label="Productos parecidos">
          {picks.map((p) => (
            <li key={p.slug}><Link className="chip" to={`/p/${p.slug}`}>{p.name}</Link></li>
          ))}
        </ul>
      )}
    </section>
  )
}
