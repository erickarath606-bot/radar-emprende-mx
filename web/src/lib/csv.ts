import type { ProductReport } from '../data/types'
import { stateName } from './states'

type Row = (string | number | null)[]

function cell(v: string | number | null): string {
  const raw = v === null ? '' : String(v)
  // Excel ejecuta lo que empieza con = + - @ tab o CR; el nombre puede venir de lo que alguien buscó.
  const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[",\n;']/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Reporte en CSV plano (una fila por dato) para abrir en Excel. Montos en pesos (MXN). */
export function reportToCsv(r: ProductReport): string {
  const rows: Row[] = [['seccion', 'lugar', 'dato', 'valor']]
  rows.push(['producto', '', 'nombre', r.name], ['producto', '', 'actualizado', r.updated])
  if (r.trends) {
    rows.push(['interes', 'México', 'cambio anual %', r.trends.yoy])
    for (const [st, v] of Object.entries(r.trends.byState)) rows.push(['interes', stateName(st), 'interes 0-100', v])
  }
  if (r.marketplace) {
    const m = r.marketplace
    rows.push(['mercado libre', 'México', 'publicaciones', m.listings])
    rows.push(['mercado libre', 'México', 'precio p25 (MXN)', m.priceP25], ['mercado libre', 'México', 'precio p75 (MXN)', m.priceP75])
    for (const [st, v] of Object.entries(m.sellersByState)) rows.push(['mercado libre', stateName(st), 'vendedores', v])
  }
  if (r.competition) {
    for (const [st, c] of Object.entries(r.competition.byState)) {
      rows.push(['competencia', stateName(st), 'negocios', c.count], ['competencia', stateName(st), 'negocios por 100 mil hab.', c.per100k])
    }
  }
  if (r.social) rows.push(['redes', 'México', 'videos YouTube', r.social.videos], ['redes', 'México', 'vistas YouTube', r.social.views])
  for (const o of r.opportunity) rows.push(['oportunidad', stateName(o.state), 'indice 0-100', o.score], ['oportunidad', stateName(o.state), 'motivo', o.reason])
  for (const p of r.points ?? []) {
    const where = `${p.name}, ${stateName(p.state)}`
    rows.push(['puntos', where, 'negocios', p.businesses], ['puntos', where, 'ventas min (MXN)', p.salesMxnMin], ['puntos', where, 'ventas max (MXN)', p.salesMxnMax])
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

export function downloadCsv(name: string, text: string): void {
  const blob = new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
