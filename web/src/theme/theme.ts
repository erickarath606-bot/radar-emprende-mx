import { useCallback, useEffect, useState } from 'react'

export type ThemeId = 'rosa' | 'agave' | 'talavera' | 'cempasuchil' | 'universal' | 'propio'
export type Mode = 'light' | 'dark' | 'auto'
export type Scale = 1 | 1.12 | 1.25

export interface Prefs {
  theme: ThemeId
  custom: string
  mode: Mode
  contrast: boolean
  scale: Scale
}

export const STORAGE_KEY = 'radar-prefs'
export const DEFAULT_PREFS: Prefs = { theme: 'rosa', custom: '#7A3FD1', mode: 'light', contrast: false, scale: 1 }

const THEMES: readonly ThemeId[] = ['rosa', 'agave', 'talavera', 'cempasuchil', 'universal', 'propio']
const MODES: readonly Mode[] = ['light', 'dark', 'auto']
const SCALES: readonly Scale[] = [1, 1.12, 1.25]
const HEX = /^#[0-9a-f]{6}$/i
const DARK_INK = '#12141F'
const LIGHT_INK = '#FFFFFF'

function pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

export function loadPrefs(): Prefs {
  let raw: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (parsed && typeof parsed === 'object') raw = parsed as Record<string, unknown>
  } catch {
    return DEFAULT_PREFS
  }
  return {
    theme: pick(raw.theme, THEMES, DEFAULT_PREFS.theme),
    custom: typeof raw.custom === 'string' && HEX.test(raw.custom) ? raw.custom : DEFAULT_PREFS.custom,
    mode: pick(raw.mode, MODES, DEFAULT_PREFS.mode),
    contrast: raw.contrast === true,
    scale: pick(raw.scale, SCALES, DEFAULT_PREFS.scale),
  }
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p))
  } catch {
    // Modo privado o almacenamiento lleno: la preferencia vale solo en esta visita.
  }
}

function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = ch.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Color de texto legible sobre un acento elegido por la persona. */
export function inkFor(accent: string): string {
  return contrastRatio(LIGHT_INK, accent) >= contrastRatio(DARK_INK, accent) ? LIGHT_INK : DARK_INK
}

export function applyPrefs(p: Prefs, root: HTMLElement = document.documentElement): void {
  const dark = p.mode === 'dark' || (p.mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  root.dataset.theme = p.theme
  root.dataset.mode = dark ? 'dark' : 'light'
  if (p.contrast) root.dataset.contrast = 'alto'
  else delete root.dataset.contrast
  root.style.setProperty('--text-scale', String(p.scale))
  if (p.theme === 'propio') {
    root.style.setProperty('--accent', p.custom)
    root.style.setProperty('--accent-ink', inkFor(p.custom))
  } else {
    root.style.removeProperty('--accent')
    root.style.removeProperty('--accent-ink')
  }
}

export function usePrefs(): [Prefs, (p: Prefs) => void] {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  useEffect(() => {
    applyPrefs(prefs)
    if (prefs.mode !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyPrefs(prefs)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [prefs])
  const update = useCallback((p: Prefs) => {
    savePrefs(p)
    setPrefs(p)
  }, [])
  return [prefs, update]
}
