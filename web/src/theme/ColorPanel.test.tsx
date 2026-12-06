import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ColorPanel } from './ColorPanel'
import { DEFAULT_PREFS } from './theme'

test('elegir una paleta avisa el cambio', async () => {
  const onChange = vi.fn()
  render(<ColorPanel open prefs={DEFAULT_PREFS} onChange={onChange} onClose={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: /Agave/ }))
  expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_PREFS, theme: 'agave' })
})

test('la paleta activa está marcada', () => {
  render(<ColorPanel open prefs={{ ...DEFAULT_PREFS, theme: 'universal' }} onChange={() => {}} onClose={() => {}} />)
  expect(screen.getByRole('button', { name: /Universal/ })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: /Rosa mexicano/ })).toHaveAttribute('aria-pressed', 'false')
})

test('modo oscuro, contraste y tamaño', async () => {
  const onChange = vi.fn()
  render(<ColorPanel open prefs={DEFAULT_PREFS} onChange={onChange} onClose={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Oscuro' }))
  expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, mode: 'dark' })
  await userEvent.click(screen.getByRole('checkbox', { name: 'Contraste alto' }))
  expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, contrast: true })
  await userEvent.click(screen.getByRole('button', { name: 'Texto grande' }))
  expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, scale: 1.25 })
})

test('Escape cierra', async () => {
  const onClose = vi.fn()
  render(<ColorPanel open prefs={DEFAULT_PREFS} onChange={() => {}} onClose={onClose} />)
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalled()
})

test('cerrado no se muestra', () => {
  render(<ColorPanel open={false} prefs={DEFAULT_PREFS} onChange={() => {}} onClose={() => {}} />)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
