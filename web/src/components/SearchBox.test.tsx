import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { expect, test } from 'vitest'
import { SearchBox } from './SearchBox'
import type { Catalog } from '../data/types'

const catalog: Catalog = {
  updated: '2026-12-06',
  products: [
    { slug: 'velas-aromaticas', name: 'Velas aromáticas', synonyms: [], category: 'Hogar', trend: 'sube' },
    { slug: 'salsa-macha', name: 'Salsa macha', synonyms: [], category: 'Alimentos', trend: null },
  ],
}

function Where() {
  const l = useLocation()
  return <output data-testid="where">{l.pathname + l.search}</output>
}

function setup() {
  render(
    <MemoryRouter>
      <SearchBox catalog={catalog} />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
  return screen.getByRole('combobox', { name: 'Producto' })
}

test('muestra coincidencias y se elige con teclado', async () => {
  const input = setup()
  await userEvent.type(input, 'vela')
  expect(screen.getByRole('option', { name: /Velas aromáticas/ })).toBeInTheDocument()
  await userEvent.keyboard('{ArrowDown}{Enter}')
  expect(screen.getByTestId('where')).toHaveTextContent('/p/velas-aromaticas')
})

test('propone ¿Quisiste decir? y lo aplica al hacer clic', async () => {
  const input = setup()
  await userEvent.type(input, 'salza mach')
  await userEvent.click(screen.getByRole('button', { name: /salsa macha/i }))
  expect(input).toHaveValue('salsa macha')
})

test('Enter con error de dedo corrige y avisa', async () => {
  const input = setup()
  await userEvent.type(input, 'zalsa macha{Enter}')
  expect(screen.getByTestId('where')).toHaveTextContent('/p/salsa-macha?de=zalsa%20macha')
})

test('término desconocido va a búsqueda libre', async () => {
  const input = setup()
  await userEvent.type(input, 'llaveros de resina{Enter}')
  expect(screen.getByTestId('where')).toHaveTextContent('/p/llaveros-de-resina?libre=1&q=llaveros%20de%20resina')
})

test('búsqueda vacía no navega', async () => {
  const input = setup()
  await userEvent.type(input, '   {Enter}')
  expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/)
  expect(screen.getByRole('alert')).toHaveTextContent('Escribe un producto')
})
