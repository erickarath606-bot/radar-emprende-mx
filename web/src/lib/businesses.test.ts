import { describe, expect, test } from 'vitest'
import type { Business } from '../data/types'
import { calcMargin } from './calc'
import { filterBusinesses, mailUrl, mapsUrl, safeWeb, shares, sizeGroups, stateShares, telUrl } from './businesses'

const biz = (over: Partial<Business>): Business => ({
  name: 'VELAS LUZ', activity: 'Comercio al por menor', size: '0 a 5 personas', address: 'CALLE HIDALGO 12',
  city: 'Pachuca de Soto', state: 'HGO', lat: 20.1, lon: -98.7, web: '', ...over,
})

describe('porcentajes', () => {
  test('shares calcula el porcentaje de cada parte y ordena de mayor a menor', () => {
    expect(shares({ a: 1, b: 3 })).toEqual([
      { label: 'b', count: 3, pct: 75 },
      { label: 'a', count: 1, pct: 25 },
    ])
    expect(shares({})).toEqual([])
  })

  test('sizeGroups junta los estratos del DENUE en cuatro tamaños', () => {
    const g = sizeGroups({ '0 a 5 personas': 6, '6 a 10 personas': 2, '11 a 30 personas': 1, '251 y más personas': 1 })
    expect(g).toEqual([
      { label: 'Micro (hasta 10 personas)', count: 8, pct: 80 },
      { label: 'Pequeño (11 a 50)', count: 1, pct: 10 },
      { label: 'Grande (más de 250)', count: 1, pct: 10 },
    ])
  })

  test('stateShares ignora estados sin dato y deja los mayores primero', () => {
    const r = stateShares({ HGO: { count: 3, per100k: 1 }, QRO: { count: 1, per100k: 1 }, COL: { count: null, per100k: null } }, 5)
    expect(r).toEqual([
      { label: 'HGO', count: 3, pct: 75 },
      { label: 'QRO', count: 1, pct: 25 },
    ])
  })
})

describe('lista de negocios', () => {
  const list = [biz({}), biz({ name: 'AROMAS DEL NORTE', city: 'Monterrey', state: 'NL' })]

  test('filtra por texto en nombre, ciudad o actividad, sin importar acentos', () => {
    expect(filterBusinesses(list, 'monterrey', '').map((b) => b.name)).toEqual(['AROMAS DEL NORTE'])
    expect(filterBusinesses(list, 'pachúca', '').map((b) => b.name)).toEqual(['VELAS LUZ'])
  })

  test('filtra por estado', () => {
    expect(filterBusinesses(list, '', 'NL')).toHaveLength(1)
    expect(filterBusinesses(list, '', '')).toHaveLength(2)
  })

  test('mapsUrl abre Google Maps en las coordenadas del negocio', () => {
    expect(mapsUrl(biz({}))).toBe('https://www.google.com/maps/search/?api=1&query=20.1%2C-98.7')
  })
})

describe('calculadora', () => {
  test('con piezas esperadas calcula ingreso y ganancia al mes', () => {
    expect(calcMargin({ cost: 50, price: 150, fixedMonthly: 2000, expectedUnits: 40 })).toMatchObject({
      monthlyRevenue: 6000, monthlyProfit: 2000, breakEvenUnits: 20,
    })
  })

  test('sin piezas esperadas no inventa ingreso', () => {
    expect(calcMargin({ cost: 50, price: 150, fixedMonthly: 2000 })).toMatchObject({ monthlyRevenue: null, monthlyProfit: null })
  })

  test('compara el precio con el rango típico de la competencia', () => {
    expect(calcMargin({ cost: 50, price: 100, fixedMonthly: 0, typicalLow: 120, typicalHigh: 200 }).pricePosition).toBe('debajo')
    expect(calcMargin({ cost: 50, price: 150, fixedMonthly: 0, typicalLow: 120, typicalHigh: 200 }).pricePosition).toBe('dentro')
    expect(calcMargin({ cost: 50, price: 250, fixedMonthly: 0, typicalLow: 120, typicalHigh: 200 }).pricePosition).toBe('arriba')
    expect(calcMargin({ cost: 50, price: 250, fixedMonthly: 0 }).pricePosition).toBeNull()
  })
})

describe('contacto de proveedores', () => {
  test('telUrl deja solo dígitos y descarta lo que no parece teléfono', () => {
    expect(telUrl(' (771) 123-4567 ')).toBe('tel:7711234567')
    expect(telUrl('N/A')).toBeNull()
    expect(telUrl('12345')).toBeNull()
  })
  test('mailUrl solo acepta un correo sencillo', () => {
    expect(mailUrl(' Ventas@Ceras.mx ')).toBe('mailto:ventas@ceras.mx')
    expect(mailUrl('no tiene')).toBeNull()
    expect(mailUrl('a@b.mx?bcc=x@y.mx')).toBeNull()
  })
  test('safeWeb solo enlaza http(s)', () => {
    expect(safeWeb('www.cerera.mx')).toBe('https://www.cerera.mx/')
    expect(safeWeb('javascript:alert(1)')).toBeNull()
  })
})
