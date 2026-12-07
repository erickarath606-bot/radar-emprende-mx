import { expect, test } from 'vitest'
import { business, sample, type Business } from './sources'

const b = (name: string) => ({ name }) as Business

test('sample reparte por turnos entre estados y respeta el tope', () => {
  expect(sample([[b('h0'), b('h1'), b('h2'), b('h3')], [b('q0')], []], 4).map((x) => x.name)).toEqual(['h0', 'q0', 'h1', 'h2'])
})

test('business descarta filas sin coordenadas', () => {
  expect(business({ Nombre: 'X', Latitud: '', Longitud: '-98' }, 'HGO')).toBeNull()
  expect(business({ Nombre: 'X', Latitud: '0', Longitud: '0' }, 'HGO')).toBeNull()
})
