import { useRef } from 'react'

export type Tab = { id: string; label: string }
type Props = { tabs: Tab[]; active: string; onChange: (id: string) => void; label: string }

/** Pestañas WAI-ARIA: flechas, Inicio y Fin mueven el foco y la selección. */
export function Tabs({ tabs, active, onChange, label }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const idx = Math.max(0, tabs.findIndex((t) => t.id === active))

  const go = (i: number) => {
    const n = (i + tabs.length) % tabs.length
    onChange(tabs[n].id)
    refs.current[n]?.focus()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: idx + 1, ArrowLeft: idx - 1, Home: 0, End: tabs.length - 1 }
    if (!(e.key in keys)) return
    e.preventDefault()
    go(keys[e.key])
  }

  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => { refs.current[i] = el }}
          id={`tab-${t.id}`}
          type="button"
          role="tab"
          aria-selected={i === idx}
          aria-controls={`panel-${t.id}`}
          tabIndex={i === idx ? 0 : -1}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
