import { useEffect, useRef } from 'react'
import { PALETTES } from './themes'
import type { Mode, Prefs, Scale } from './theme'

type Props = {
  open: boolean
  prefs: Prefs
  onChange: (p: Prefs) => void
  onClose: () => void
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
  { id: 'auto', label: 'Del sistema' },
]
const SIZES: { id: Scale; label: string; fontSize: string }[] = [
  { id: 1, label: 'Texto normal', fontSize: '0.9rem' },
  { id: 1.12, label: 'Texto mediano', fontSize: '1.05rem' },
  { id: 1.25, label: 'Texto grande', fontSize: '1.2rem' },
]

export function ColorPanel({ open, prefs, onChange, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    panel.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  const set = (patch: Partial<Prefs>) => onChange({ ...prefs, ...patch })

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="colores-titulo" ref={panel}>
        <button type="button" className="drawer-close" aria-label="Cerrar" onClick={onClose}>
          ×
        </button>
        <h2 id="colores-titulo">Colores del sitio</h2>
        <p className="drawer-note">Se guardan en este navegador.</p>

        <fieldset>
          <legend>Paleta</legend>
          <div className="swatches">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                className="swatch"
                aria-pressed={prefs.theme === p.id}
                onClick={() => set({ theme: p.id })}
              >
                <span className="swatch-row" aria-hidden="true">
                  {p.colors.map((c) => (
                    <i key={c} style={{ background: c }} />
                  ))}
                </span>
                {p.name}
                <small>{p.note}</small>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Tu propio color</legend>
          <div className="custom-color">
            <input
              type="color"
              value={prefs.custom}
              aria-label="Elegir color de acento"
              onChange={(e) => set({ theme: 'propio', custom: e.target.value })}
            />
            <p>El mapa y las gráficas se ajustan solos a partir de este color.</p>
          </div>
        </fieldset>

        <fieldset>
          <legend>Modo</legend>
          <div className="segmented">
            {MODES.map((m) => (
              <button key={m.id} type="button" aria-pressed={prefs.mode === m.id} onClick={() => set({ mode: m.id })}>
                {m.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Lectura</legend>
          <label className="toggle">
            Contraste alto
            <input type="checkbox" checked={prefs.contrast} onChange={(e) => set({ contrast: e.target.checked })} />
          </label>
          <div className="segmented">
            {SIZES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.label}
                aria-pressed={prefs.scale === s.id}
                style={{ fontSize: s.fontSize }}
                onClick={() => set({ scale: s.id })}
              >
                A
              </button>
            ))}
          </div>
        </fieldset>

        <div className="drawer-preview">
          Así se verá el mapa
          <span className="ramp" aria-hidden="true">
            <i style={{ background: 'var(--s1)' }} />
            <i style={{ background: 'var(--s2)' }} />
            <i style={{ background: 'var(--s3)' }} />
            <i style={{ background: 'var(--s4)' }} />
            <i style={{ background: 'var(--s5)' }} />
          </span>
        </div>
      </div>
    </>
  )
}
