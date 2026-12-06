import { NavLink, Link } from 'react-router-dom'

type Props = { onOpenColors: () => void }

const NAV = [
  { to: '/explorar', label: 'Explorar' },
  { to: '/comparar', label: 'Comparar' },
  { to: '/metodo', label: 'Cómo leemos los datos' },
]

export function Header({ onOpenColors }: Props) {
  return (
    <header className="site-header">
      <Link className="logo" to="/" aria-label="Radar Emprende, inicio">
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
          <circle cx="15" cy="15" r="13" fill="none" stroke="var(--ink)" strokeWidth="2.5" />
          <circle cx="15" cy="15" r="6.5" fill="none" stroke="var(--ink)" strokeWidth="2.5" opacity=".45" />
          <path d="M15 15 L26 8" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="21" cy="19" r="2.6" fill="var(--accent)" />
        </svg>
        Radar Emprende
      </Link>
      <nav className="site-nav" aria-label="Principal">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to}>
            {n.label}
          </NavLink>
        ))}
      </nav>
      <button type="button" className="btn-colores" aria-haspopup="dialog" onClick={onOpenColors}>
        <span className="dots" aria-hidden="true">
          <i style={{ background: 'var(--accent)' }} />
          <i style={{ background: 'var(--s3)' }} />
          <i style={{ background: 'var(--ink)' }} />
        </span>
        <span className="txt">Colores</span>
        <span className="sr-only">del sitio</span>
      </button>
    </header>
  )
}
