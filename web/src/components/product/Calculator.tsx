import { useId, useState } from 'react'
import { calcMargin } from '../../lib/calc'
import { formatInt, formatMXN } from '../../lib/money'

const DEFAULT_FIXED = 2000

function num(raw: string): number {
  const n = Number(raw.replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

export function Calculator({ suggestedPrice }: { suggestedPrice: number | null }) {
  const id = useId()
  const [cost, setCost] = useState('')
  const [price, setPrice] = useState(suggestedPrice ? String(suggestedPrice) : '')
  const [fixed, setFixed] = useState(String(DEFAULT_FIXED))
  const r = calcMargin({ cost: num(cost), price: num(price), fixedMonthly: num(fixed) })
  const ready = cost !== '' && price !== ''

  const field = (key: string, label: string, value: string, set: (v: string) => void, hint?: string) => (
    <div className="field">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <input
        id={`${id}-${key}`}
        type="number"
        min={0}
        inputMode="decimal"
        value={value}
        aria-describedby={hint ? `${id}-${key}-hint` : undefined}
        onChange={(e) => set(e.target.value)}
      />
      {hint && <small id={`${id}-${key}-hint`} className="sub">{hint}</small>}
    </div>
  )

  return (
    <section className="panel" aria-labelledby={`${id}-t`}>
      <h3 id={`${id}-t`}>Calculadora de arranque</h3>
      <p className="sub">Cuántas piezas al mes necesitas vender para cubrir tus gastos fijos.</p>
      <div className="calc">
        {field('cost', 'Costo por pieza (MXN)', cost, setCost)}
        {field('price', 'Precio de venta (MXN)', price, setPrice, suggestedPrice ? 'Precargado con el precio típico en Mercado Libre.' : undefined)}
        {field('fixed', 'Gastos fijos al mes (MXN)', fixed, setFixed)}
      </div>
      {ready ? (
        <div className="calc-out" aria-live="polite">
          <div className="kpi"><b>{formatMXN(r.margin)}</b><span>ganancia por pieza</span></div>
          <div className="kpi"><b>{r.marginPct === null ? '—' : `${r.marginPct} %`}</b><span>margen sobre el precio</span></div>
          <div className="kpi">
            <b>{r.breakEvenUnits === null ? 'No alcanza' : `${formatInt(r.breakEvenUnits)} piezas`}</b>
            <span>{r.breakEvenUnits === null ? 'el precio no cubre el costo por pieza' : 'al mes para cubrir gastos fijos'}</span>
          </div>
        </div>
      ) : (
        <p className="sub">Escribe el costo por pieza para ver el resultado.</p>
      )}
    </section>
  )
}
