import { describe, expect, test, vi } from 'vitest'
import { DEFAULT_PREFS, applyPrefs, contrastRatio, inkFor, loadPrefs, savePrefs } from './theme'

describe('preferencias', () => {
  test('prefs corruptas usan Rosa mexicano', () => {
    localStorage.setItem('radar-prefs', '{roto')
    expect(loadPrefs()).toEqual(DEFAULT_PREFS)
    localStorage.setItem('radar-prefs', JSON.stringify({ theme: 'inexistente', scale: 9 }))
    const p = loadPrefs()
    expect(p.theme).toBe('rosa')
    expect(p.scale).toBe(1)
  })

  test('guarda y recupera', () => {
    savePrefs({ ...DEFAULT_PREFS, theme: 'agave', mode: 'dark', scale: 1.25 })
    expect(loadPrefs()).toMatchObject({ theme: 'agave', mode: 'dark', scale: 1.25 })
  })
})

describe('applyPrefs', () => {
  test('pone los atributos del tema', () => {
    const root = document.createElement('html')
    applyPrefs({ ...DEFAULT_PREFS, theme: 'talavera', contrast: true, scale: 1.12 }, root)
    expect(root.dataset.theme).toBe('talavera')
    expect(root.dataset.mode).toBe('light')
    expect(root.dataset.contrast).toBe('alto')
    expect(root.style.getPropertyValue('--text-scale')).toBe('1.12')
  })

  test('modo auto sigue al sistema', () => {
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    const root = document.createElement('html')
    applyPrefs({ ...DEFAULT_PREFS, mode: 'auto' }, root)
    expect(root.dataset.mode).toBe('dark')
    spy.mockRestore()
  })

  test('color propio fija --accent y se quita al volver a una paleta', () => {
    const root = document.createElement('html')
    applyPrefs({ ...DEFAULT_PREFS, theme: 'propio', custom: '#7A3FD1' }, root)
    expect(root.style.getPropertyValue('--accent')).toBe('#7A3FD1')
    applyPrefs({ ...DEFAULT_PREFS, theme: 'rosa' }, root)
    expect(root.style.getPropertyValue('--accent')).toBe('')
  })

  test('el texto del acento propio es legible', () => {
    expect(inkFor('#FFE000')).toBe('#12141F')
    expect(inkFor('#1E3FA8')).toBe('#FFFFFF')
    expect(contrastRatio('#FFFFFF', '#D1006F')).toBeCloseTo(5.33, 1)
  })
})
