import type { Source } from '../data/types'

export function SourceNote({ sources, extra }: { sources: Source[]; extra?: string }) {
  if (!sources.length && !extra) return null
  return (
    <p className="note">
      Fuente:{' '}
      {sources.map((s, i) => (
        <span key={s.name}>
          {i > 0 && '; '}
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.name}
          </a>
          , {s.date}
        </span>
      ))}
      {extra && ` ${extra}`}
    </p>
  )
}
