import { Link } from 'react-router-dom'
import { SearchBox } from '../components/SearchBox'
import { TileMap } from '../components/TileMap'
import { loadCatalog, loadExplore, loadProduct } from '../data/load'
import { useLoad } from '../data/useLoad'
import type { CatalogEntry, Explore } from '../data/types'
import { stateName } from '../lib/states'

const SUGGESTIONS = 4

function pickSuggestions(explore: Explore | null, products: CatalogEntry[]): { slug: string; name: string }[] {
  const rising = explore?.rising ?? []
  const rest = products.filter((p) => !rising.some((r) => r.slug === p.slug))
  return [...rising, ...rest].slice(0, SUGGESTIONS)
}

export function Home() {
  const catalog = useLoad(loadCatalog, 'catalog')
  const explore = useLoad(loadExplore, 'explore')
  const cat = catalog.status === 'ready' ? catalog.data : null
  const exp = explore.status === 'ready' ? explore.data : null
  const chips = pickSuggestions(exp, cat?.products ?? [])
  const featured = exp?.rising[0]?.slug ?? ''

  return (
    <section className="hero">
      <div>
        <h1>¿Dónde se vende lo que quieres vender?</h1>
        <p className="lede">
          Escribe un producto y mira en qué estados lo buscan, cuántos negocios ya lo venden y dónde nadie lo está
          ofreciendo todavía.
        </p>
        <SearchBox catalog={cat} />
        {chips.length > 0 && (
          <nav className="chips" aria-label="Productos que están subiendo">
            {chips.map((c) => (
              <Link key={c.slug} className="chip" to={`/p/${c.slug}`}>
                {c.name}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {featured && <FeaturedMap slug={featured} />}
    </section>
  )
}

function FeaturedMap({ slug }: { slug: string }) {
  const report = useLoad(() => loadProduct(slug), `p:${slug}`)
  if (report.status !== 'ready' || !report.data.trends) return null
  const { name, trends } = report.data
  const entries = Object.entries(trends.byState)
  const mean = entries.reduce((s, [, v]) => s + v, 0) / Math.max(1, entries.length)
  const [topCode, topValue] = entries.reduce((a, b) => (b[1] > a[1] ? b : a), ['', -1] as [string, number])
  const ratio = mean > 0 ? topValue / mean : 0
  const lower = name.toLowerCase()

  return (
    <aside className="card mapcard">
      <h2>Interés por {lower}</h2>
      <p className="sub">Búsquedas en Google por estado, últimos 5 años (0 a 100)</p>
      <TileMap values={trends.byState} label={`Interés por ${lower} en Google, por estado`} />
      {topCode && ratio > 1 && (
        <p className="callout">
          <strong>{stateName(topCode)}</strong> lo busca {ratio.toFixed(1)} veces más que el promedio de los estados.{' '}
          <Link to={`/p/${slug}`}>Ver el análisis completo</Link>
        </p>
      )}
    </aside>
  )
}
