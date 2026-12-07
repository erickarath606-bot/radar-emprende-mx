import { afterEach, expect, test, vi } from 'vitest'
import { business, denue, sample, type Business } from './sources'

const b = (name: string) => ({ name }) as Business

test('sample reparte por turnos entre estados y respeta el tope', () => {
  expect(sample([[b('h0'), b('h1'), b('h2'), b('h3')], [b('q0')], []], 4).map((x) => x.name)).toEqual(['h0', 'q0', 'h1', 'h2'])
})

test('business descarta filas sin coordenadas', () => {
  expect(business({ Nombre: 'X', Latitud: '', Longitud: '-98' }, 'HGO')).toBeNull()
  expect(business({ Nombre: 'X', Latitud: '0', Longitud: '0' }, 'HGO')).toBeNull()
})

afterEach(() => vi.unstubAllGlobals())

const fila = (Nombre: string, Clase_actividad: string, extra: Record<string, string> = {}) =>
  ({ Nombre, Clase_actividad, Estrato: '6 a 10 personas', Ubicacion: 'PACHUCA, Pachuca de Soto, HIDALGO', Latitud: '20.1', Longitud: '-98.7', ...extra })

test('business limpia teléfono y correo', () => {
  const x = business(fila('CERAS', 'x', { Telefono: ' 7711234567 ', Correo_e: 'VENTAS@CERAS.MX ' }), 'HGO')!
  expect([x.phone, x.email]).toEqual(['7711234567', 'ventas@ceras.mx'])
})

test('denue separa a mayoristas y fabricantes como proveedores (igual que Python)', async () => {
  const rows = [
    fila('CERAS DEL CENTRO', 'Comercio al por mayor de otras materias primas', { Telefono: '7711234567' }),
    fila('VELAS HIDALGO', 'Fabricación de velas', { Latitud: '', Longitud: '' }),
    fila('AROMAS', 'Comercio al por menor de artículos de regalo'),
  ]
  vi.stubGlobal('fetch', vi.fn(async (u: string) => (String(u).includes('/13/1/') ? Response.json(rows) : new Response('No hay resultados.'))))
  const s = (await denue('velas', { DENUE_TOKEN: 'k' })).businesses.suppliers
  // el fabricante sin coordenadas cuenta en el total aunque no entre a la lista
  expect(s.total).toBe(2)
  expect(s.list.map((b) => b.name)).toEqual(['CERAS DEL CENTRO'])
})
