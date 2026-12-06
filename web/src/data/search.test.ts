import { describe, expect, test } from 'vitest'
import { buildVocab, levenshtein, normalize, searchCatalog, slugify, suggest } from './search'
import type { Catalog } from './types'

const catalog: Catalog = {
  updated: '2026-12-06',
  products: [
    { slug: 'velas-aromaticas', name: 'Velas aromáticas', synonyms: ['velas de soya'], category: 'Hogar', trend: 'sube' },
    { slug: 'salsa-macha', name: 'Salsa macha', synonyms: ['chile en aceite'], category: 'Alimentos', trend: null },
    { slug: 'tenis', name: 'Tenis', synonyms: ['sneakers', 'zapatillas deportivas'], category: 'Ropa', trend: 'estable' },
    { slug: 'cafe-de-especialidad', name: 'Café de especialidad', synonyms: ['café en grano'], category: 'Alimentos', trend: null },
  ],
}

describe('normalize y slugify', () => {
  test('quita acentos, mayúsculas y espacios extra', () => {
    expect(normalize('  Café   DE Especialidad ')).toBe('cafe de especialidad')
    expect(slugify('Llaveros de Resina!')).toBe('llaveros-de-resina')
  })
  test('levenshtein', () => {
    expect(levenshtein('salza', 'salsa')).toBe(1)
    expect(levenshtein('', 'abc')).toBe(3)
  })
})

describe('searchCatalog', () => {
  test('ignora acentos y mayúsculas', () => {
    expect(searchCatalog('Velas Aromaticas', catalog)[0].slug).toBe('velas-aromaticas')
    expect(searchCatalog('café', catalog)[0].slug).toBe('cafe-de-especialidad')
  })
  test('usa sinónimos', () => {
    expect(searchCatalog('sneakers', catalog)[0].slug).toBe('tenis')
  })
  test('tolera un error de dedo', () => {
    expect(searchCatalog('vela aromatca', catalog)[0].slug).toBe('velas-aromaticas')
  })
  test('sin coincidencias devuelve []', () => {
    expect(searchCatalog('xqzw', catalog)).toEqual([])
    expect(searchCatalog('   ', catalog)).toEqual([])
  })
  test('prefijo antes que contenido', () => {
    expect(searchCatalog('sal', catalog)[0].slug).toBe('salsa-macha')
  })
})

describe('suggest (autocorrector)', () => {
  const vocab = buildVocab(catalog)
  test('corrige palabra por palabra y recupera acentos', () => {
    expect(suggest('vela aromatcas', vocab)).toBe('velas aromáticas')
    expect(suggest('salza macha', vocab)).toBe('salsa macha')
  })
  test('palabras correctas no se tocan', () => {
    expect(suggest('tenis', vocab)).toBeNull()
    expect(suggest('cafe de especialidad', vocab)).toBeNull()
  })
  test('palabras cortas solo aceptan un error', () => {
    expect(suggest('tens', vocab)).toBe('tenis')
    expect(suggest('xyz', vocab)).toBeNull()
  })
  test('el vocabulario extra corrige términos fuera del catálogo', () => {
    expect(suggest('jugetes', vocab)).toBe('juguetes')
  })
})
