import { useId, useState } from 'react'
import { calcMargin, mlFixedFee } from '../../lib/calc'
import { formatInt, formatMXN } from '../../lib/money'

const DEFAULT_FIXED = 2000
// Punto medio de la publicación clásica (10 % a 17 % según la categoría); cada quien la ajusta a la suya.
const DEFAULT_COMMISSION = 15

function num(raw: string): number {
  const n = Number(raw.replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

type Props = { suggestedPrice: number | null; priceSource?: string; typicalLow?: number | null; typicalHigh?: number | null }

const POSITION = {
  debajo: 'Tu precio está por debajo del rango típico: vendes más barato que la mayoría.',
  dentro: 'Tu precio está dentro del rango típico de la competencia.',
  arriba: 'Tu precio está por encima del rango típico: necesitarás algo que lo justifique (calidad, marca, entrega).',
} as const

export function Calculator({ suggestedPrice, priceSource = 'Precargado con el precio típico en Mercado Libre.', typicalLow = null, typicalHigh = null }: Props) {
  const id = useId()
  const [cost, setCost] = useState('')
  const [price, setPrice] = useState(suggestedPrice ? String(suggestedPrice) : '')
  const [fixed, setFixed] = useState(String(DEFAULT_FIXED))
  const [units, setUnits] = useState('')
  const [commission, setCommission] = useState(String(DEFAULT_COMMISSION))
  const [mlFee, setMlFee] = useState(true)
  const [shipping, setShipping] = useState('')
  const r = calcMargin({
    cost: num(cost), price: num(price), fixedMonthly: num(fixed), expectedUnits: num(units), typicalLow, typicalHigh,
    commissionPct: num(commission), fixedFee: mlFee ? mlFixedFee(num(price)) : 0, shipping: num(shipping),
  })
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
      <p className="sub">Cuántas piezas al mes necesitas vender para cubrir tus gastos fijos, ya descontando comisión y envío.</p>
      <div className="calc">
        {field('cost', 'Costo por pieza (MXN)', cost, setCost)}
        {field('price', 'Precio de venta (MXN)', price, setPrice, suggestedPrice ? priceSource : undefined)}
        {field('fixed', 'Gastos fijos al mes (MXN)', fixed, setFixed)}
        {field('commission', 'Comisión de la tienda (%)', commission, setCommission, 'Mercado Libre clásica cobra de 10 % a 17 % según la categoría. Pon 0 si vendes en mano.')}
        {field('shipping', 'Envío que pagas por pieza (MXN)', shipping, setShipping, 'Opcional. Déjalo vacío si el comprador paga el envío.')}
        {field('units', 'Piezas que esperas vender al mes', units, setUnits, 'Opcional: para ver ingreso y ganancia del mes.')}
      </div>
      <label className="check">
        <input type="checkbox" checked={mlFee} onChange={(e) => setMlFee(e.target.checked)} />
        Sumar el costo fijo de Mercado Libre (de $25 MXN a $37 MXN por venta en productos de menos de $299 MXN)
      </label>
      {ready ? (
        <div className="calc-out" aria-live="polite">
          <div className="kpi"><b>{formatMXN(r.margin)}</b><span>ganancia por pieza</span></div>
          <div className="kpi"><b>{r.marginPct === null ? '—' : `${r.marginPct} %`}</b><span>margen sobre el precio</span></div>
          <div className="kpi">
            <b>{r.breakEvenUnits === null ? 'No alcanza' : `${formatInt(r.breakEvenUnits)} piezas`}</b>
            <span>{r.breakEvenUnits === null ? 'el precio no cubre el costo por pieza' : 'al mes para cubrir gastos fijos'}</span>
          </div>
          {r.monthlyRevenue !== null && (
            <div className="kpi"><b>{formatMXN(r.monthlyRevenue)}</b><span>ingreso al mes</span></div>
          )}
          {r.monthlyProfit !== null && (
            <div className="kpi"><b>{formatMXN(r.monthlyProfit)}</b><span>{r.monthlyProfit < 0 ? 'pérdida al mes' : 'ganancia al mes, ya con gastos fijos'}</span></div>
          )}
          {r.storeFee > 0 && (
            <p className="sub calc-note">
              De cada venta, {mlFee ? 'Mercado Libre' : 'la tienda'} se queda con {formatMXN(r.storeFee)} (comisión y costo fijo, ya con IVA).
              {num(shipping) > 0 && ` El envío te cuesta ${formatMXN(num(shipping))} más por pieza.`}
            </p>
          )}
          {r.pricePosition && typicalLow !== null && typicalHigh !== null && (
            <p className="sub calc-note">
              {POSITION[r.pricePosition]} Rango típico en Mercado Libre: {formatMXN(typicalLow)} a {formatMXN(typicalHigh)}.
            </p>
          )}
        </div>
      ) : (
        <p className="sub">Escribe el costo por pieza para ver el resultado.</p>
      )}
    </section>
  )
}
