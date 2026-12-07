export interface MarginInput {
  cost: number
  price: number
  fixedMonthly: number
  expectedUnits?: number
  /** Rango típico de precio de la competencia (p25 a p75 en Mercado Libre). */
  typicalLow?: number | null
  typicalHigh?: number | null
  /** Comisión de la tienda en línea sobre el precio, en %. */
  commissionPct?: number
  /** Cargo fijo por venta de la tienda (MXN). */
  fixedFee?: number
  /** Envío que paga el vendedor por pieza (MXN). */
  shipping?: number
}

export interface MarginResult {
  /** Lo que cobra la tienda por pieza: comisión + cargo fijo, con IVA. */
  storeFee: number
  margin: number
  marginPct: number | null
  breakEvenUnits: number | null
  monthlyRevenue: number | null
  monthlyProfit: number | null
  pricePosition: 'debajo' | 'dentro' | 'arriba' | null
}

const money = (n: number) => Math.round(n * 100) / 100
const IVA = 1.16

/** Costo fijo por venta de Mercado Libre (publicación clásica) para productos de menos de $299. */
export function mlFixedFee(price: number): number {
  if (price >= 299) return 0
  return price < 99 ? 25 : price < 149 ? 30 : 37
}

export function calcMargin({
  cost, price, fixedMonthly, expectedUnits, typicalLow, typicalHigh, commissionPct = 0, fixedFee = 0, shipping = 0,
}: MarginInput): MarginResult {
  const storeFee = money((price * commissionPct / 100 + fixedFee) * IVA)
  const margin = money(price - cost - storeFee - shipping)
  const units = expectedUnits && expectedUnits > 0 ? expectedUnits : null
  const hasRange = typicalLow != null && typicalHigh != null && typicalHigh > 0
  return {
    storeFee,
    margin,
    marginPct: price > 0 ? Math.round((margin / price) * 1000) / 10 : null,
    breakEvenUnits: margin > 0 ? Math.ceil(fixedMonthly / margin) : null,
    monthlyRevenue: units === null ? null : money(units * price),
    monthlyProfit: units === null ? null : money(units * margin - fixedMonthly),
    pricePosition: !hasRange ? null : price < typicalLow! ? 'debajo' : price > typicalHigh! ? 'arriba' : 'dentro',
  }
}
