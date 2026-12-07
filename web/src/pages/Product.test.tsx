import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Product } from './Product'
import { Compare } from './Compare'
import type { ProductReport } from '../data/types'

const catalog = {
  updated: '2026-12-06',
  products: [
    { slug: 'velas-aromaticas', name: 'Velas aromáticas', synonyms: [], category: 'Hogar', trend: 'sube' },
    { slug: 'salsa-macha', name: 'Salsa macha', synonyms: [], category: 'Alimentos', trend: 'sube' },
    { slug: 'tenis', name: 'Tenis', synonyms: [], category: 'Ropa', trend: null },
    { slug: 'cafe', name: 'Café', synonyms: [], category: 'Alimentos', trend: null },
  ],
}

const full: ProductReport = {
  slug: 'velas-aromaticas', name: 'Velas aromáticas', updated: '2026-12-06', partial: false,
  trends: { monthly: [{ date: '2025-12-01', value: 80 }, { date: '2026-01-01', value: 40 }], byState: { QRO: 100, HGO: 40 }, yoy: 34.6 },
  marketplace: { listings: 4210, priceP25: 129, priceP75: 349, soldRanges: ['+500', '+100'], sellersByState: { CDMX: 40, JAL: 12 } },
  competition: { byState: { QRO: { count: 30, per100k: 1.3 }, HGO: { count: 12, per100k: 0.4 } } },
  social: { videos: 120, views: 900000 },
  opportunity: [{ state: 'HGO', score: 82, reason: 'hueco_real' }, { state: 'QRO', score: 40, reason: 'mucha_competencia' }],
  points: [
    { name: 'Pachuca de Soto', municipality: 'Pachuca de Soto', state: 'HGO', lat: 20.1, lon: -98.7, businesses: 12, sellers: 3, salesMxnMin: 10000, salesMxnMax: 15000 },
  ],
  sources: [{ name: 'Google Trends', url: 'https://trends.google.com/', date: '2026-12-06' }],
  missing: [],
}

let reports: Record<string, ProductReport | null> = {}
let qqp: Record<string, unknown> = {}
const qqpIndex = { month: '2026-10', source: 'x', products: [{ p: 'Velas', s: 'velas', c: 'Artículos para el Hogar' }, { p: 'Piña', s: 'pina', c: 'Frutas Frescas' }] }
const qqpVelas = {
  producto: 'Velas', categoria: 'Artículos para el Hogar', month: '2026-10',
  items: [{ presentacion: 'Vaso 200 g. Aroma', marca: 'Luz', n: 40, min: 50, median: 65, max: 90, abasto: 45, cheapest: [{ chain: 'Soriana', median: 55 }] }],
}

beforeEach(() => {
  reports = { 'velas-aromaticas': full }
  qqp = { 'index.json': qqpIndex, 'velas.json': qqpVelas }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    let body: unknown = null
    if (url.endsWith('catalog.json')) body = catalog
    const m = url.match(/products\/([a-z0-9-]+)\.json$/)
    if (m) body = reports[m[1]] ?? null
    const q2 = url.match(/qqp\/([a-z0-9-]+\.json)$/)
    if (q2) body = qqp[q2[1]] ?? null
    if (url.startsWith('https://live.test/api/shopping')) {
      return { ok: true, json: async () => ({
        term: 'Velas aromáticas', stores: 2, priceP25: 125, priceMedian: 150, priceP75: 225,
        items: [
          { title: 'Vela de soya 200 g', price: 150, store: 'Liverpool', link: 'https://www.liverpool.com.mx/vela' },
          { title: 'Vela rara', price: 300, store: 'Tienda X', link: null },
        ],
      }) } as Response
    }
    if (url.startsWith('https://live.test/api/live')) {
      const q = new URL(url).searchParams.get('q')
      if (q === 'muchas') return { ok: false, status: 429, json: async () => ({ error: 'Hiciste muchas búsquedas nuevas.' }) } as Response
      body = { ...full, slug: 'llaveros-de-resina', name: 'Llaveros de resina', partial: true, trends: null }
    }
    return { ok: body !== null, json: async () => body } as Response
  }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function at(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/p/:slug" element={<Product />} />
        <Route path="/comparar" element={<Compare />} />
      </Routes>
    </MemoryRouter>,
  )
}

test('muestra estado vacío con 3 sugerencias del catálogo', async () => {
  at('/p/xqzw?libre=1&q=xqzw')
  expect(await screen.findByRole('heading', { name: 'No encontramos datos de «xqzw»' })).toBeInTheDocument()
  const list = await screen.findByRole('list', { name: 'Productos parecidos' })
  expect(within(list).getAllByRole('link')).toHaveLength(3)
})

test('un reporte con todas las secciones vacías también es estado vacío', async () => {
  reports.vacio = { ...full, slug: 'vacio', name: 'Vacío', trends: null, marketplace: null, competition: null, social: null, opportunity: [], points: null }
  at('/p/vacio')
  expect(await screen.findByRole('heading', { name: 'No encontramos datos de «Vacío»' })).toBeInTheDocument()
})

test('ficha parcial sin índice avisa que ambos llegan mañana', async () => {
  reports['velas-aromaticas'] = { ...full, partial: true, opportunity: [] }
  at('/p/velas-aromaticas')
  expect(await screen.findByText(/El interés de búsqueda y el Índice de Oportunidad estarán listos mañana/)).toBeInTheDocument()
})

test('ficha parcial con índice no promete lo que ya muestra', async () => {
  reports['velas-aromaticas'] = { ...full, partial: true }
  at('/p/velas-aromaticas')
  expect(await screen.findByText(/El interés de búsqueda llega mañana; el Índice de Oportunidad de hoy se calculó sin él/)).toBeInTheDocument()
  expect(screen.queryByText(/Índice de Oportunidad estarán listos mañana/)).not.toBeInTheDocument()
})

test('Mercado Libre que respondió sin publicaciones en pesos no dice que falló', async () => {
  reports['velas-aromaticas'] = { ...full, marketplace: null, missing: [] }
  at('/p/velas-aromaticas?tab=en-linea')
  expect(await screen.findByText(/Mercado Libre no tiene publicaciones en pesos/)).toBeInTheDocument()
  expect(screen.queryByText(/no respondió/)).not.toBeInTheDocument()
})

test('avisa la corrección del buscador', async () => {
  at('/p/velas-aromaticas?de=bela%20aromatica')
  expect(await screen.findByText(/Buscaste «bela aromatica»/)).toBeInTheDocument()
})

test('pestañas navegables con teclado', async () => {
  const user = userEvent.setup()
  at('/p/velas-aromaticas')
  const first = await screen.findByRole('tab', { name: 'Resumen' })
  expect(first).toHaveAttribute('aria-selected', 'true')
  first.focus()
  await user.keyboard('{ArrowRight}')
  const mapa = screen.getByRole('tab', { name: 'Mapa' })
  expect(mapa).toHaveAttribute('aria-selected', 'true')
  expect(mapa).toHaveFocus()
  expect(screen.getByRole('tabpanel', { name: 'Mapa' })).toBeInTheDocument()
  await user.keyboard('{End}')
  expect(screen.getByRole('tab', { name: 'Oportunidad' })).toHaveAttribute('aria-selected', 'true')
})

test('ningún monto aparece sin MXN en ninguna pestaña', async () => {
  const user = userEvent.setup()
  at('/p/velas-aromaticas')
  await screen.findByRole('tab', { name: 'Resumen' })
  const money = /\$[\d.,]+(?: mil| M)?(?: – \$[\d.,]+(?: mil| M)?)? MXN/g
  for (const name of ['Resumen', 'Mapa', 'Proveedores', 'Precios', 'En línea', 'Competencia', 'Redes', 'Oportunidad']) {
    await user.click(screen.getByRole('tab', { name }))
    const text = (document.body.textContent ?? '').replace(money, '')
    expect(text, `pestaña ${name}`).not.toContain('$')
  }
})

test('calculadora precarga el precio de Mercado Libre y calcula el punto de equilibrio', async () => {
  const user = userEvent.setup()
  at('/p/velas-aromaticas?tab=oportunidad')
  const price = await screen.findByLabelText('Precio de venta (MXN)')
  expect(price).toHaveValue(239)
  const cost = screen.getByLabelText('Costo por pieza (MXN)')
  await user.clear(cost)
  await user.type(cost, '50')
  await user.clear(price)
  await user.type(price, '129')
  // Por omisión resta 15 % de comisión y $30 de costo fijo, ambos con IVA: 129 - 50 - 57.25 = 21.75 por pieza
  expect(screen.getByText('92 piezas')).toBeInTheDocument()
  expect(screen.getByText(/Mercado Libre se queda con \$57 MXN/)).toBeInTheDocument()
  await user.clear(screen.getByLabelText('Comisión de la tienda (%)'))
  await user.type(screen.getByLabelText('Comisión de la tienda (%)'), '0')
  await user.click(screen.getByLabelText(/Sumar el costo fijo de Mercado Libre/))
  expect(screen.getByText('26 piezas')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Envío que pagas por pieza (MXN)'), '9')
  expect(screen.getByText('29 piezas')).toBeInTheDocument()
})

test('Redes arma enlaces de búsqueda con el término', async () => {
  at('/p/velas-aromaticas?tab=redes')
  const tiktok = await screen.findByRole('link', { name: 'TikTok' })
  expect(tiktok).toHaveAttribute('href', 'https://www.tiktok.com/search?q=Velas%20arom%C3%A1ticas')
  expect(tiktok).toHaveAttribute('rel', 'noopener noreferrer')
})

test('guardar en favoritos usa radar-favs', async () => {
  const user = userEvent.setup()
  at('/p/velas-aromaticas')
  await user.click(await screen.findByRole('button', { name: 'Guardar' }))
  expect(JSON.parse(localStorage.getItem('radar-favs') ?? '[]')).toEqual(['velas-aromaticas'])
  expect(screen.getByRole('button', { name: 'Guardado' })).toHaveAttribute('aria-pressed', 'true')
})

test('comparar acepta hasta 3 productos válidos desde la URL', async () => {
  reports['salsa-macha'] = { ...full, slug: 'salsa-macha', name: 'Salsa macha' }
  reports.tenis = { ...full, slug: 'tenis', name: 'Tenis' }
  reports.cafe = { ...full, slug: 'cafe', name: 'Café' }
  at('/comparar?p=velas-aromaticas,salsa-macha,../x,tenis,cafe')
  const table = await screen.findByRole('table', { name: 'Comparación de productos' })
  expect(within(table).getAllByRole('columnheader')).toHaveLength(4)
})

test('búsqueda libre pide el reporte en vivo al Worker', async () => {
  vi.stubEnv('VITE_LIVE_URL', 'https://live.test')
  at('/p/llaveros-de-resina?libre=1&q=llaveros%20de%20resina')
  expect(await screen.findByRole('heading', { level: 1, name: 'Llaveros de resina' })).toBeInTheDocument()
  expect(screen.getByText(/El interés de búsqueda llega mañana/)).toBeInTheDocument()
})

test('búsqueda libre muestra el mensaje del Worker cuando se excede el límite', async () => {
  vi.stubEnv('VITE_LIVE_URL', 'https://live.test')
  at('/p/muchas?libre=1&q=muchas')
  expect(await screen.findByText('Hiciste muchas búsquedas nuevas.')).toBeInTheDocument()
})

test('sin Worker configurado la búsqueda libre cae en el estado vacío', async () => {
  vi.stubEnv('VITE_LIVE_URL', '')
  at('/p/llaveros?libre=1&q=llaveros')
  expect(await screen.findByRole('heading', { name: 'No encontramos datos de «llaveros»' })).toBeInTheDocument()
})

test('producto del catálogo sin reporte todavía: lo dice en vez de «no encontramos»', async () => {
  vi.stubEnv('VITE_LIVE_URL', '')
  at('/p/tenis')
  expect(await screen.findByRole('heading', { name: 'Tenis todavía no tiene datos' })).toBeInTheDocument()
  expect(screen.getByText(/próxima actualización nocturna/)).toBeInTheDocument()
})

test('producto del catálogo sin reporte se pide en vivo si hay Worker', async () => {
  vi.stubEnv('VITE_LIVE_URL', 'https://live.test')
  at('/p/tenis')
  expect(await screen.findByRole('heading', { level: 1, name: 'Llaveros de resina' })).toBeInTheDocument()
})

test('comparar filtra la lista de productos y conserva los elegidos', async () => {
  at('/comparar?p=tenis')
  const box = await screen.findByLabelText('Buscar producto para comparar')
  await userEvent.type(box, 'cafe')
  const group = screen.getByRole('group', { name: 'Productos para comparar' })
  expect(within(group).getByRole('button', { name: 'Café' })).toBeInTheDocument()
  expect(within(group).getByRole('button', { name: 'Tenis' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(group).queryByRole('button', { name: 'Salsa macha' })).not.toBeInTheDocument()
})

test('estado que DENUE no respondió muestra guion, no cero', async () => {
  reports['velas-aromaticas'] = { ...full, competition: { byState: { ...full.competition!.byState, COL: { count: null, per100k: null } } } }
  at('/p/velas-aromaticas?tab=competencia')
  const row = (await screen.findByRole('cell', { name: 'Colima' })).closest('tr')!
  expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Colima', '—', '—'])
})

test('la pestaña Negocios lista cada negocio con su enlace a Google Maps y sus porcentajes', async () => {
  reports = {
    'velas-aromaticas': {
      ...full,
      businesses: {
        total: 3,
        list: [
          { name: 'VELAS LUZ', activity: 'Comercio al por menor de regalos', size: '0 a 5 personas', address: 'CALLE HIDALGO 12', city: 'Pachuca de Soto', state: 'HGO', lat: 20.1, lon: -98.7, web: 'javascript:alert(1)' },
          { name: 'CERERA QRO', activity: 'Fabricación de velas', size: '11 a 30 personas', address: 'AV. ZARAGOZA 3', city: 'Querétaro', state: 'QRO', lat: 20.6, lon: -100.4, web: 'www.cerera.mx' },
        ],
        bySize: { '0 a 5 personas': 2, '11 a 30 personas': 1 },
        byActivity: [{ name: 'Comercio al por menor de regalos', count: 2 }, { name: 'Fabricación de velas', count: 1 }],
      },
    },
  }
  const user = userEvent.setup()
  at('/p/velas-aromaticas')
  await user.click(await screen.findByRole('tab', { name: 'Negocios' }))
  const list = screen.getByRole('region', { name: 'Lista de negocios' })
  expect(within(list).getAllByRole('row')).toHaveLength(3)
  expect(within(list).getAllByRole('link', { name: 'Google Maps' })[0]).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=20.1%2C-98.7')
  // un sitio con esquema peligroso no se enlaza; uno sin esquema se abre con https
  expect(within(list).getAllByRole('link', { name: 'Sitio web' })).toHaveLength(1)
  expect(within(list).getByRole('link', { name: 'Sitio web' })).toHaveAttribute('href', 'https://www.cerera.mx/')
  expect(within(screen.getByRole('list', { name: 'Negocios por tamaño' })).getByText(/66.7 %/)).toBeInTheDocument()

  await user.type(screen.getByLabelText('Buscar por nombre, ciudad o actividad'), 'querétaro')
  expect(within(list).getAllByRole('row')).toHaveLength(2)
})

test('sin DENUE la pestaña Negocios explica de dónde saldrá la lista', async () => {
  const user = userEvent.setup()
  at('/p/velas-aromaticas')
  await user.click(await screen.findByRole('tab', { name: 'Negocios' }))
  expect(screen.getByText(/La lista de negocios sale del DENUE/)).toBeInTheDocument()
})

test('En línea enlaza a otras tiendas aunque Mercado Libre no responda', async () => {
  reports['velas-aromaticas'] = { ...full, marketplace: null, missing: ['Mercado Libre'] }
  at('/p/velas-aromaticas?tab=en-linea')
  const stores = await screen.findByRole('list', { name: 'Tiendas en línea' })
  expect(within(stores).getByRole('link', { name: 'Amazon México' })).toHaveAttribute('href', 'https://www.amazon.com.mx/s?k=Velas%20arom%C3%A1ticas')
  expect(within(stores).getByRole('link', { name: 'Mercado Libre' })).toHaveAttribute('href', 'https://listado.mercadolibre.com.mx/Velas-arom%C3%A1ticas')
  expect(within(stores).getAllByRole('link').length).toBeGreaterThanOrEqual(8)
})

test('Proveedores lista mayoristas y fabricantes con teléfono, correo y enlaces para buscar más', async () => {
  const ceras = { name: 'CERAS DEL CENTRO', activity: 'Comercio al por mayor de materias primas', size: '6 a 10 personas', address: 'CALLE HIDALGO 1', city: 'Pachuca de Soto', state: 'HGO' as const, lat: 20.1, lon: -98.7, web: '', phone: '(771) 123-4567', email: 'VENTAS@CERAS.MX' }
  const sinDatos = { ...ceras, name: 'VELAS HIDALGO', activity: 'Fabricación de velas', phone: 'N/A', email: '' }
  reports['velas-aromaticas'] = {
    ...full,
    businesses: { total: 5, list: [ceras, sinDatos], bySize: {}, byActivity: [], suppliers: { total: 2, list: [ceras, sinDatos] } },
  }
  at('/p/velas-aromaticas?tab=proveedores')
  const list = await screen.findByRole('region', { name: 'Lista de proveedores' })
  expect(within(list).getAllByRole('link', { name: /Llamar/ })).toHaveLength(1)
  expect(within(list).getByRole('link', { name: /Llamar/ })).toHaveAttribute('href', 'tel:7711234567')
  expect(within(list).getByRole('link', { name: /Correo/ })).toHaveAttribute('href', 'mailto:ventas@ceras.mx')
  const more = screen.getByRole('list', { name: 'Buscar más proveedores' })
  expect(within(more).getByRole('link', { name: 'Alibaba' })).toHaveAttribute('href', 'https://www.alibaba.com/trade/search?SearchText=Velas%20arom%C3%A1ticas')
})

test('sin DENUE la pestaña Proveedores sigue dando dónde buscarlos', async () => {
  at('/p/velas-aromaticas?tab=proveedores')
  expect(await screen.findByRole('list', { name: 'Buscar más proveedores' })).toBeInTheDocument()
  expect(screen.getByText(/proveedores registrados salen del DENUE/)).toBeInTheDocument()
})

test('Precios muestra lo que cobran las tiendas según Profeco', async () => {
  at('/p/velas-aromaticas?tab=precios')
  const table = await screen.findByRole('region', { name: 'Precios de Velas' })
  const row = within(table).getAllByRole('row')[1]
  expect(row).toHaveTextContent('Vaso 200 g. Aroma')
  expect(row).toHaveTextContent('$65 MXN')
  expect(row).toHaveTextContent('$45 MXN')
  expect(row).toHaveTextContent('Soriana')
  expect(screen.getByText(/octubre de 2026/)).toBeInTheDocument()
})

test('Precios dice claro cuando Profeco no mide el producto', async () => {
  reports['velas-aromaticas'] = { ...full, name: 'Piñatas' }
  at('/p/velas-aromaticas?tab=precios')
  expect(await screen.findByText(/Profeco no mide «Piñatas»/)).toBeInTheDocument()
})

test('sin Mercado Libre la calculadora toma el precio típico de Profeco', async () => {
  reports['velas-aromaticas'] = { ...full, marketplace: null }
  at('/p/velas-aromaticas?tab=oportunidad')
  expect(await screen.findByDisplayValue('65')).toHaveAccessibleName('Precio de venta (MXN)')
  expect(screen.getByText(/precio típico en tiendas según Profeco/)).toBeInTheDocument()
})

test('Precios en tiendas en línea se piden con un botón y enlazan a cada tienda', async () => {
  vi.stubEnv('VITE_LIVE_URL', 'https://live.test')
  const user = userEvent.setup()
  at('/p/velas-aromaticas?tab=precios')
  await user.click(await screen.findByRole('button', { name: 'Ver precios en tiendas en línea' }))
  const list = await screen.findByRole('region', { name: 'Precios en tiendas en línea' })
  expect(within(list).getAllByRole('row')).toHaveLength(3)
  expect(within(list).getByRole('link', { name: /Liverpool/ })).toHaveAttribute('href', 'https://www.liverpool.com.mx/vela')
  expect(within(list).getAllByRole('link')).toHaveLength(1)
  expect(within(list).getByText('$150 MXN')).toBeInTheDocument()
})
