import { useId } from 'react'
import { formatInt, formatMXN } from '../lib/money'
import type { PointFilter } from '../lib/points'

type Props = {
  value: PointFilter
  ceiling: number
  shown: number
  total: number
  onChange: (next: PointFilter) => void
}

/** Convierte lo que escribe la persona ("$12,500", "12 500") en pesos enteros. */
function parsePesos(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '')
  return digits ? Number(digits) : 0
}

export function SalesFilter({ value, ceiling, shown, total, onChange }: Props) {
  const id = useId()
  const top = Math.max(ceiling, value.max, 1)
  const step = Math.max(1, Math.round(top / 100))

  const setMin = (n: number) => onChange({ ...value, min: Math.min(Math.max(0, n), value.max) })
  const setMax = (n: number) => onChange({ ...value, max: Math.max(n, value.min) })

  return (
    <fieldset className="filters">
      <legend>Filtrar lugares por ventas estimadas</legend>
      <div className="filters-row">
        <label htmlFor={`${id}-min`}>Ventas mínimas (MXN)</label>
        <div className="money-field">
          <span aria-hidden="true">$</span>
          <input
            id={`${id}-min`}
            inputMode="numeric"
            autoComplete="off"
            value={String(value.min)}
            onChange={(e) => setMin(parsePesos(e.target.value))}
          />
          <span aria-hidden="true">MXN</span>
        </div>
        <label htmlFor={`${id}-max`}>Ventas máximas (MXN)</label>
        <div className="money-field">
          <span aria-hidden="true">$</span>
          <input
            id={`${id}-max`}
            inputMode="numeric"
            autoComplete="off"
            value={String(value.max)}
            onChange={(e) => setMax(parsePesos(e.target.value))}
          />
          <span aria-hidden="true">MXN</span>
        </div>
      </div>
      <div className="dual-range">
        <input
          type="range"
          min={0}
          max={top}
          step={step}
          value={value.min}
          aria-label="Deslizador del mínimo"
          aria-valuetext={formatMXN(value.min)}
          onChange={(e) => setMin(Number(e.target.value))}
        />
        <input
          type="range"
          min={0}
          max={top}
          step={step}
          value={value.max}
          aria-label="Deslizador del máximo"
          aria-valuetext={formatMXN(value.max)}
          onChange={(e) => setMax(Number(e.target.value))}
        />
      </div>
      <p className="filters-scale">
        <span>{formatMXN(0)}</span>
        <span>{formatMXN(top, { compact: true })}</span>
      </p>
      <div className="filters-row">
        <label htmlFor={`${id}-biz`}>Mínimo de negocios</label>
        <input
          id={`${id}-biz`}
          className="biz-field"
          type="number"
          min={0}
          value={value.minBusinesses}
          onChange={(e) => onChange({ ...value, minBusinesses: Math.max(0, parsePesos(e.target.value)) })}
        />
      </div>
      <p className="filters-count" aria-live="polite">
        {formatInt(shown)} de {formatInt(total)} lugares
      </p>
    </fieldset>
  )
}
