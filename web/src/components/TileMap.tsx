import { STATES, stateName } from '../lib/states'
import type { StateCode } from '../data/types'

type Props = {
  values: Record<StateCode, number>
  label: string
  selected?: StateCode | null
  onSelect?: (code: StateCode) => void
  format?: (v: number) => string
}

const COLS = 10
const ROWS = 5

/** Nivel 1–5 por cuantiles entre los estados con dato. */
export function levels(values: Record<StateCode, number>): Record<StateCode, number> {
  const entries = Object.entries(values).filter(([, v]) => Number.isFinite(v))
  const sorted = [...entries].sort((a, b) => a[1] - b[1])
  const out: Record<StateCode, number> = {}
  sorted.forEach(([code], i) => {
    out[code] = sorted.length === 1 ? 5 : Math.min(5, Math.floor((i / (sorted.length - 1)) * 4.999) + 1)
  })
  return out
}

export function TileMap({ values, label, selected, onSelect, format = String }: Props) {
  const lv = levels(values)
  const cells: (typeof STATES[number] | null)[] = Array(COLS * ROWS).fill(null)
  STATES.forEach((s) => (cells[s.row * COLS + s.col] = s))
  return (
    <div>
      <div className="tiles" role="group" aria-label={label}>
        {cells.map((s, i) => {
          if (!s) return <span key={i} className="tile-empty" aria-hidden="true" />
          const v = values[s.code]
          const has = v !== undefined && Number.isFinite(v)
          return (
            <button
              key={s.code}
              type="button"
              className={`tile${has ? ` l${lv[s.code]}` : ''}`}
              aria-label={`${s.name}: ${has ? format(v) : 'sin dato'}`}
              aria-pressed={selected === s.code}
              title={`${s.name}: ${has ? format(v) : 'sin dato'}`}
              onClick={() => onSelect?.(s.code)}
            >
              {s.code}
            </button>
          )
        })}
      </div>
      <div className="legend" aria-hidden="true">
        <span>Menos</span>
        <span className="ramp">
          <i style={{ background: 'var(--s1)' }} />
          <i style={{ background: 'var(--s2)' }} />
          <i style={{ background: 'var(--s3)' }} />
          <i style={{ background: 'var(--s4)' }} />
          <i style={{ background: 'var(--s5)' }} />
        </span>
        <span>Más</span>
      </div>
      {selected && (
        <p className="tile-detail" aria-live="polite">
          <strong>{stateName(selected)}</strong>: {values[selected] !== undefined ? format(values[selected]) : 'sin dato'}
        </p>
      )}
    </div>
  )
}
