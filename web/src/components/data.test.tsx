import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { TileMap, levels } from './TileMap'
import { OpportunityList, REASON_LABEL } from './OpportunityList'
import { Kpis } from './Kpis'
import { TrendChart } from './TrendChart'
import { SourceNote } from './SourceNote'
import type { ProductReport, Reason } from '../data/types'

test('levels reparte en 5 niveles por cuantiles', () => {
  const l = levels({ AGS: 10, BC: 20, BCS: 30, CAM: 40, COA: 50 })
  expect(new Set(Object.values(l)).size).toBe(5)
  expect(l.AGS).toBe(1)
  expect(l.COA).toBe(5)
})

test('TileMap: cuadros con nivel, sin dato sin nivel, y selección', async () => {
  const onSelect = vi.fn()
  render(<TileMap values={{ QRO: 82, CDMX: 40 }} label="Interés" onSelect={onSelect} />)
  const qro = screen.getByRole('button', { name: 'Querétaro: 82' })
  expect(qro.className).toMatch(/l\d/)
  const col = screen.getByRole('button', { name: 'Colima: sin dato' })
  expect(col.className).not.toMatch(/l\d/)
  await userEvent.click(qro)
  expect(onSelect).toHaveBeenCalledWith('QRO')
})

test('OpportunityList traduce todas las razones', () => {
  const reasons = Object.keys(REASON_LABEL) as Reason[]
  expect(reasons).toHaveLength(8)
  render(<OpportunityList items={reasons.map((r, i) => ({ state: 'QRO', score: 90 - i, reason: r }))} limit={8} />)
  for (const r of reasons) expect(screen.getByText(REASON_LABEL[r])).toBeInTheDocument()
})

const base: ProductReport = {
  slug: 'x', name: 'X', updated: '2026-12-06', partial: false, trends: null, marketplace: null, competition: null,
  social: null, opportunity: [], points: null, sources: [], missing: [],
}

test('Kpis omite lo que no hay y muestra precios en MXN', () => {
  const { rerender } = render(<Kpis report={base} />)
  expect(screen.queryByText(/publicaciones/)).not.toBeInTheDocument()
  rerender(<Kpis report={{ ...base, marketplace: { listings: 4210, priceP25: 129, priceP75: 349, soldRanges: [], sellersByState: {} } }} />)
  expect(screen.getByText('4,210')).toBeInTheDocument()
  expect(screen.getByText('$129 – $349 MXN')).toBeInTheDocument()
})

test('TrendChart sin puntos no dibuja la línea', () => {
  const { container } = render(<TrendChart points={[]} label="Interés" />)
  expect(container.querySelector('path')).toBeNull()
  expect(screen.getByText(/Sin datos de interés/)).toBeInTheDocument()
})

test('TrendChart describe los picos', () => {
  const pts = Array.from({ length: 24 }, (_, i) => ({ date: `2025-${String((i % 12) + 1).padStart(2, '0')}`, value: i === 4 || i === 16 ? 100 : 20 }))
  render(<TrendChart points={pts} label="Interés" />)
  expect(screen.getByRole('img', { name: /mayo/ })).toBeInTheDocument()
})

test('SourceNote enlaza fuentes externas de forma segura', () => {
  render(<SourceNote sources={[{ name: 'Google Trends', url: 'https://trends.google.com', date: '2026-12-05' }]} />)
  const link = screen.getByRole('link', { name: 'Google Trends' })
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  expect(screen.getByText(/2026-12-05/)).toBeInTheDocument()
})
