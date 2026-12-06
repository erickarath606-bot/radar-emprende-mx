import { expect, test } from 'vitest'
import { reportToCsv } from './csv'
import type { ProductReport } from '../data/types'

const base = { slug: 'x', updated: '2026-12-06', partial: true, trends: null, marketplace: null, competition: null, social: null, opportunity: [], points: null, sources: [], missing: [] } as unknown as ProductReport

test('el CSV neutraliza fórmulas que vienen del nombre buscado', () => {
  const csv = reportToCsv({ ...base, name: '=HYPERLINK("http://x","y")' })
  expect(csv).toContain(`"'=HYPERLINK(""http://x"",""y"")"`)
  expect(reportToCsv({ ...base, name: '+1' })).toContain(`'+1`)
})
