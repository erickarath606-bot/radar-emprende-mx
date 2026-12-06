import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AppRoutes, Layout } from '../App'

const catalog = {
  updated: '2026-12-06',
  products: [
    { slug: 'velas-aromaticas', name: 'Velas aromáticas', synonyms: [], category: 'Hogar', trend: 'sube' },
    { slug: 'salsa-macha', name: 'Salsa macha', synonyms: [], category: 'Alimentos', trend: null },
  ],
}
const explore = {
  updated: '2026-12-06',
  rising: [
    { slug: 'velas-aromaticas', name: 'Velas aromáticas', yoy: 34.6 },
    { slug: 'salsa-macha', name: 'Salsa macha', yoy: 18.7 },
  ],
  byState: { QRO: [{ slug: 'velas-aromaticas', name: 'Velas aromáticas', score: 82 }] },
}
const report = {
  slug: 'velas-aromaticas', name: 'Velas aromáticas', updated: '2026-12-06', partial: false,
  trends: { monthly: [], byState: { QRO: 100, HGO: 40 }, yoy: 34.6 },
  marketplace: null, competition: null, social: null, opportunity: [], points: null, sources: [], missing: [],
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = url.endsWith('catalog.json') ? catalog : url.endsWith('explore.json') ? explore : url.includes('products/') ? report : null
    return { ok: body !== null, json: async () => body } as Response
  }))
})
afterEach(() => vi.unstubAllGlobals())

function at(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Layout><AppRoutes /></Layout>
    </MemoryRouter>,
  )
}

test('inicio: titular, buscador y sugerencias de lo que sube', async () => {
  at('/')
  expect(screen.getByRole('heading', { level: 1, name: /Dónde se vende/ })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Producto' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Salsa macha' })).toHaveAttribute('href', '/p/salsa-macha')
  expect(await screen.findByRole('group', { name: /Interés por velas aromáticas/i })).toBeInTheDocument()
})

test('explorar: lista lo que sube y el top del estado elegido', async () => {
  at('/explorar/QRO')
  expect(await screen.findByText('+34.6 %')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /Querétaro/ })).toBeInTheDocument()
  expect(await screen.findByText('82')).toBeInTheDocument()
})

test('explorar con estado inválido no se rompe', async () => {
  at('/explorar/XXX')
  expect(await screen.findByText(/Elige un estado para ver/)).toBeInTheDocument()
})

test('método: explica fuentes, pesos y que no hay ventas exactas', () => {
  at('/metodo')
  expect(screen.getByRole('heading', { level: 1, name: /Cómo leemos los datos/ })).toBeInTheDocument()
  expect(screen.getByText(/DENUE/, { selector: 'th' })).toBeInTheDocument()
  expect(screen.getByText('35 %')).toBeInTheDocument()
  expect(screen.getAllByText(/ventas exactas/i).length).toBeGreaterThan(0)
})
