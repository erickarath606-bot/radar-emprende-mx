import { expect, test } from 'vitest'
import { matchProfeco, monthLabel } from './profeco'

const index = ['Miel de Abeja', 'Piña', 'Microbicida', 'Cerveza', 'Crema', 'Crema de Cacahuate', 'Chocolate', 'Chocolate en Tablillas', 'Tamales']
  .map((p) => ({ p, s: p.toLowerCase().replace(/\s+/g, '-'), c: 'X' }))
const names = (term: string) => matchProfeco(term, index).map((x) => x.p)

test('empata por palabras completas, sin acentos ni plurales', () => {
  expect(names('Miel de abeja')).toEqual(['Miel de Abeja'])
  expect(names('Cerveza artesanal')).toEqual(['Cerveza'])
  expect(names('tamal')).toEqual(['Tamales'])
})

test('no confunde palabras que solo se parecen', () => {
  expect(names('Piñatas')).toEqual([])
  expect(names('Bicicletas')).toEqual([])
})

test('se queda con el producto más específico', () => {
  expect(names('Crema de cacahuate')).toEqual(['Crema de Cacahuate'])
  expect(names('Chocolate artesanal')).toEqual(['Chocolate'])
})

test('nombre del mes en español', () => {
  expect(monthLabel('2026-10')).toBe('octubre de 2026')
})
