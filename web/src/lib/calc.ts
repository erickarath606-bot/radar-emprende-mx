export interface MarginInput {
  cost: number
  price: number
  fixedMonthly: number
  expectedUnits?: number
  /** Rango típico de precio de la competencia (p25 a p75 en Mercado Libre). */
  typicalLow?: number | null
  typicalHigh?: number | null
}

export interface MarginResult {
  margin: number
  marginPct: number | null
  breakEvenUnits: number | null
  monthlyRevenue: number | null
  monthlyProfit: number | null
  pricePosition: 'debajo' | 'dentro' | 'arriba' | null
}

const money = (n: number) => Math.round(n * 100) / 100

export function calcMargin({ cost, price, fixedMonthly, expectedUnits, typicalLow, typicalHigh }: MarginInput): MarginResult {
  const margin = money(price - cost)
  const units = expectedUnits && expectedUnits > 0 ? expectedUnits : null
  const hasRange = typicalLow != null && typicalHigh != null && typicalHigh > 0
  return {
    margin,
    marginPct: price > 0 ? Math.round((margin / price) * 1000) / 10 : null,
    breakEvenUnits: margin > 0 ? Math.ceil(fixedMonthly / margin) : null,
    monthlyRevenue: units === null ? null : money(units * price),
    monthlyProfit: units === null ? null : money(units * margin - fixedMonthly),
    pricePosition: !hasRange ? null : price < typicalLow! ? 'debajo' : price > typicalHigh! ? 'arriba' : 'dentro',
  }
}
