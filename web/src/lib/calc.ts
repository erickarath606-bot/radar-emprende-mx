export interface MarginInput { cost: number; price: number; fixedMonthly: number }
export interface MarginResult { margin: number; marginPct: number | null; breakEvenUnits: number | null }

export function calcMargin({ cost, price, fixedMonthly }: MarginInput): MarginResult {
  const margin = Math.round((price - cost) * 100) / 100
  return {
    margin,
    marginPct: price > 0 ? Math.round((margin / price) * 1000) / 10 : null,
    breakEvenUnits: margin > 0 ? Math.ceil(fixedMonthly / margin) : null,
  }
}
