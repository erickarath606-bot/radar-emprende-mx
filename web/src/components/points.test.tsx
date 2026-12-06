import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { SalesFilter } from './SalesFilter'
import { PointList } from './PointList'
import type { Point } from '../data/types'

const pts: Point[] = [
  { name: 'Pachuca de Soto', municipality: 'Pachuca de Soto', state: 'HGO', lat: 20.1, lon: -98.7, businesses: 12, sellers: 3, salesMxnMin: 10000, salesMxnMax: 15000 },
  { name: 'Querétaro', municipality: 'Querétaro', state: 'QRO', lat: 20.6, lon: -100.4, businesses: 30, sellers: 0, salesMxnMin: null, salesMxnMax: null },
]

test('SalesFilter cambia mínimo y máximo en pesos', () => {
  const onChange = vi.fn()
  render(<SalesFilter value={{ min: 0, max: 100000, minBusinesses: 0 }} ceiling={100000} shown={1} total={2} onChange={onChange} />)
  fireEvent.change(screen.getByLabelText('Ventas mínimas (MXN)'), { target: { value: '10000' } })
  expect(onChange).toHaveBeenLastCalledWith({ min: 10000, max: 100000, minBusinesses: 0 })
  fireEvent.change(screen.getByLabelText('Ventas máximas (MXN)'), { target: { value: '50000' } })
  expect(onChange).toHaveBeenLastCalledWith({ min: 0, max: 50000, minBusinesses: 0 })
  expect(screen.getByText('1 de 2 lugares')).toBeInTheDocument()
})

test('SalesFilter no deja el mínimo arriba del máximo', () => {
  const onChange = vi.fn()
  render(<SalesFilter value={{ min: 0, max: 20000, minBusinesses: 0 }} ceiling={100000} shown={0} total={0} onChange={onChange} />)
  fireEvent.change(screen.getByLabelText('Ventas mínimas (MXN)'), { target: { value: '30000' } })
  expect(onChange).toHaveBeenLastCalledWith({ min: 20000, max: 20000, minBusinesses: 0 })
})

test('SalesFilter acepta texto con signos de pesos y comas', () => {
  const onChange = vi.fn()
  render(<SalesFilter value={{ min: 0, max: 100000, minBusinesses: 0 }} ceiling={100000} shown={0} total={0} onChange={onChange} />)
  fireEvent.change(screen.getByLabelText('Ventas mínimas (MXN)'), { target: { value: '$12,500' } })
  expect(onChange).toHaveBeenLastCalledWith({ min: 12500, max: 100000, minBusinesses: 0 })
})

test('PointList muestra lugares con montos en MXN y permite elegir', async () => {
  const onSelect = vi.fn()
  render(<PointList points={pts} onSelect={onSelect} />)
  expect(screen.getByText('$10,000 – $15,000 MXN')).toBeInTheDocument()
  expect(screen.getByText('30 negocios')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Pachuca de Soto/ }))
  expect(onSelect).toHaveBeenCalledWith(pts[0])
})

test('PointList vacía explica qué hacer', () => {
  render(<PointList points={[]} onSelect={() => {}} />)
  expect(screen.getByText(/Ningún lugar cumple el filtro/)).toBeInTheDocument()
})
