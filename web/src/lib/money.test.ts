import { expect, test } from 'vitest'
import { formatMXN } from './money'
import { calcMargin } from './calc'
import { filterPoints } from './points'
import type { Point } from '../data/types'

test('pesos mexicanos con sufijo MXN', () => {
  expect(formatMXN(1234)).toBe('$1,234 MXN')
  expect(formatMXN(129.5)).toBe('$130 MXN')
  expect(formatMXN(0)).toBe('$0 MXN')
})

test('formato compacto', () => {
  expect(formatMXN(1200, { compact: true })).toBe('$1.2 mil MXN')
  expect(formatMXN(3_400_000, { compact: true })).toBe('$3.4 M MXN')
  expect(formatMXN(950, { compact: true })).toBe('$950 MXN')
})

test('calculadora de margen', () => {
  expect(calcMargin({ cost: 50, price: 129, fixedMonthly: 2000 })).toMatchObject({ margin: 79, marginPct: 61.2, breakEvenUnits: 26 })
  expect(calcMargin({ cost: 150, price: 129, fixedMonthly: 2000 }).breakEvenUnits).toBeNull()
  expect(calcMargin({ cost: 0, price: 0, fixedMonthly: 0 }).marginPct).toBeNull()
})

const p = (name: string, min: number | null, max: number | null, businesses = 0): Point => ({
  name, municipality: name, state: 'QRO', lat: 20, lon: -100, businesses, sellers: 1, salesMxnMin: min, salesMxnMax: max,
})

test('filtro de ventas mínimo y máximo en pesos', () => {
  const pts = [p('a', 5000, 9000), p('b', 8000, 12000), p('c', 40000, 80000), p('d', 60000, 90000), p('e', null, null, 4)]
  const names = filterPoints(pts, { min: 10000, max: 50000, minBusinesses: 0 }).map((x) => x.name)
  expect(names).toEqual(['b', 'c'])
})

test('puntos sin ventas solo aparecen con mínimo 0', () => {
  const pts = [p('e', null, null, 4)]
  expect(filterPoints(pts, { min: 0, max: Infinity, minBusinesses: 0 })).toHaveLength(1)
  expect(filterPoints(pts, { min: 1, max: Infinity, minBusinesses: 0 })).toHaveLength(0)
})

test('mínimo de negocios', () => {
  const pts = [p('x', null, null, 1), p('y', null, null, 5)]
  expect(filterPoints(pts, { min: 0, max: Infinity, minBusinesses: 3 }).map((x) => x.name)).toEqual(['y'])
})
