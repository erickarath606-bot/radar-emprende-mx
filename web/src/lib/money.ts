const WHOLE = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 })

function short(n: number, div: number): string {
  return (n / div).toFixed(1).replace(/\.0$/, '')
}

/** Todo monto de la interfaz pasa por aquí: pesos mexicanos, sin centavos, con "MXN". */
export function formatMXN(n: number, opts: { compact?: boolean } = {}): string {
  const abs = Math.abs(n)
  if (opts.compact && abs >= 1_000_000) return `$${short(n, 1_000_000)} M MXN`
  if (opts.compact && abs >= 1_000) return `$${short(n, 1_000)} mil MXN`
  return `${WHOLE.format(n)} MXN`
}

export function formatRangeMXN(lo: number, hi: number, opts: { compact?: boolean } = {}): string {
  if (Math.round(lo) === Math.round(hi)) return formatMXN(lo, opts)
  return `${formatMXN(lo, opts).replace(' MXN', '')} – ${formatMXN(hi, opts)}`
}

export const formatInt = (n: number) => new Intl.NumberFormat('es-MX').format(Math.round(n))
