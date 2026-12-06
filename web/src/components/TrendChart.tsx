type Pt = { date: string; value: number }
type Props = { points: Pt[]; label: string }

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const W = 600
const H = 220
const PAD = { l: 40, r: 12, t: 16, b: 30 }

/** Meses del año que en promedio superan 1.2 veces la media (máximo dos). */
export function peakMonths(points: Pt[]): string[] {
  const sums = Array(12).fill(0)
  const counts = Array(12).fill(0)
  points.forEach((p) => {
    const m = Number(p.date.slice(5, 7)) - 1
    if (m >= 0 && m < 12) {
      sums[m] += p.value
      counts[m] += 1
    }
  })
  const avg = sums.map((s, i) => (counts[i] ? s / counts[i] : 0))
  const mean = avg.reduce((a, b) => a + b, 0) / (avg.filter((x) => x > 0).length || 1)
  return avg
    .map((v, i) => ({ v, i }))
    .filter((x) => x.v > mean * 1.2)
    .sort((a, b) => b.v - a.v)
    .slice(0, 2)
    .map((x) => MONTHS[x.i])
}

export function TrendChart({ points, label }: Props) {
  if (!points.length) return <p className="sub">Sin datos de interés de búsqueda todavía.</p>
  const max = Math.max(...points.map((p) => p.value), 1)
  const x = (i: number) => PAD.l + (i / Math.max(points.length - 1, 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b)
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${H - PAD.b} L${PAD.l} ${H - PAD.b}Z`
  const peaks = peakMonths(points)
  const desc = `${label}. ${peaks.length ? `Meses más altos: ${peaks.join(' y ')}.` : 'Sin temporada marcada.'}`
  const years = points.map((p, i) => ({ i, p })).filter(({ p }) => p.date.endsWith('-01'))
  const top = points.reduce((b, p, i) => (p.value > points[b].value ? i : b), 0)
  return (
    <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={desc}>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(max * f)} y2={y(max * f)} stroke="var(--line)" />
          <text x={4} y={y(max * f) + 4} fontSize="12" fill="var(--muted)">{Math.round(max * f)}</text>
        </g>
      ))}
      {years.map(({ i, p }) => (
        <text key={p.date} x={x(i)} y={H - 8} fontSize="12" fill="var(--muted)" textAnchor="middle">{p.date.slice(0, 4)}</text>
      ))}
      <path d={area} fill="var(--accent)" opacity="0.12" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(top)} cy={y(points[top].value)} r="5" fill="var(--accent)" />
    </svg>
  )
}
