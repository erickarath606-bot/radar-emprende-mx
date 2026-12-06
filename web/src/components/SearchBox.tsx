import { useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { buildVocab, normalize, searchCatalog, slugify, suggest } from '../data/search'
import type { Catalog } from '../data/types'

type Props = { catalog: Catalog | null; initial?: string }

const MAX_LEN = 60

export function SearchBox({ catalog, initial = '' }: Props) {
  const navigate = useNavigate()
  const listId = useId()
  const [query, setQuery] = useState(initial)
  const [active, setActive] = useState(-1)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')

  const vocab = useMemo(() => (catalog ? buildVocab(catalog) : new Map<string, string>()), [catalog])
  const matches = useMemo(() => (catalog ? searchCatalog(query, catalog) : []), [catalog, query])
  const correction = useMemo(() => {
    if (!catalog || normalize(query).length < 3) return null
    const fixed = suggest(query, vocab)
    return fixed && normalize(fixed) !== normalize(query) ? fixed : null
  }, [catalog, query, vocab])

  const go = (slug: string, search = '') => {
    setOpen(false)
    navigate(`/p/${slug}${search}`)
  }

  const submit = () => {
    const q = query.trim()
    if (!q) {
      setError('Escribe un producto para analizar.')
      return
    }
    if (q.length > MAX_LEN) {
      setError(`Usa menos de ${MAX_LEN} caracteres.`)
      return
    }
    setError('')
    if (active >= 0 && matches[active]) return go(matches[active].slug)
    const exactish = catalog ? searchCatalog(q, catalog, 1) : []
    if (exactish.length && !correction) return go(exactish[0].slug)
    if (correction && catalog) {
      const fixed = searchCatalog(correction, catalog, 1)
      if (fixed.length) return go(fixed[0].slug, `?de=${encodeURIComponent(q)}`)
    }
    if (exactish.length) return go(exactish[0].slug)
    const slug = slugify(q)
    if (!slug) {
      setError('Usa letras o números para buscar.')
      return
    }
    go(slug, `?libre=1&q=${encodeURIComponent(q)}`)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(i + 1, matches.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, -1))
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    }
  }

  const showList = open && matches.length > 0

  return (
    <div className="search">
      <form
        className="search-box"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label htmlFor={`${listId}-q`} className="sr-only">
          Producto
        </label>
        <input
          id={`${listId}-q`}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          maxLength={MAX_LEN + 20}
          placeholder="Ej. salsa macha, tenis de segunda mano"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(-1)
            setOpen(true)
            setError('')
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        <button type="submit">Analizar</button>
      </form>
      {showList && (
        <ul className="suggestions" role="listbox" id={listId} aria-label="Productos del catálogo">
          {matches.map((m, i) => (
            <li
              key={m.slug}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault()
                go(m.slug)
              }}
            >
              {m.name}
              <small>{m.category}</small>
            </li>
          ))}
        </ul>
      )}
      {correction && (
        <p className="didyoumean">
          ¿Quisiste decir{' '}
          <button type="button" onClick={() => { setQuery(correction); setOpen(true) }}>
            {correction}
          </button>
          ?
        </p>
      )}
      {error && (
        <p className="didyoumean" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
