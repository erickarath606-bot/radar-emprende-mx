type Series = { name: string; points: { date: string; value: number }[] }

/** Okabe-Ito: se distinguen con cualquier tipo de daltonismo, en cualquier tema. */
export const SERIES_COLORS = ['#0072B2', '#D55E00', '#009E73']
const DASHES = ['', '8 5', '2 4']
const W = 600
const H = 240
const PAD = { l: 36, r: 12, t: 14, b: 28 }

export function CompareChart({ series }: { series: Series[] }) {
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort()
  if (!dates.length) return <p className="sub">Ninguno de estos productos tiene interés de búsqueda todavía.</p>
  const x = (d: string) => PAD.l + (dates.indexOf(d) / Math.max(1, dates.length - 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - v / 100) * (H - PAD.t - PAD.b)
  const years = dates.filter((d) => d.endsWith('-01-01'))
  const label = `Interés mensual en Google de ${series.map((s) => s.name).join(', ')}, de 0 a 100`

  return (
    <figure className="compare-chart">
      <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{v}</text>
          </g>
        ))}
        {years.map((d) => (
          <text key={d} x={x(d)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{d.slice(0, 4)}</text>
        ))}
        {series.map((s, i) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={SERIES_COLORS[i]}
            strokeWidth="2.5"
            strokeDasharray={DASHES[i]}
            strokeLinejoin="round"
            points={s.points.map((p) => `${x(p.date)},${y(p.value)}`).join(' ')}
          />
        ))}
      </svg>
      <figcaption className="compare-legend">
        {series.map((s, i) => (
          <span key={s.name}>
            <svg width="28" height="10" aria-hidden="true"><line x1="0" x2="28" y1="5" y2="5" stroke={SERIES_COLORS[i]} strokeWidth="3" strokeDasharray={DASHES[i]} /></svg>
            {s.name}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}
