import { useEffect, useRef, useState } from 'react'
import type { Map as MlMap, GeoJSONSource, StyleSpecification } from 'maplibre-gl'
import type { Business, Point } from '../data/types'
import { mapsUrl } from '../lib/businesses'
import { cssVarToRgb } from '../lib/cssColor'
import { formatInt, formatRangeMXN } from '../lib/money'
import { stateName } from '../lib/states'

type Props = {
  points: Point[]
  selected: Point | null
  onSelect: (p: Point | null) => void
  businesses?: Business[]
}

const MX_BOUNDS: [[number, number], [number, number]] = [[-118.6, 14.3], [-86.5, 32.9]]
const STATES_URL = './data/mx-estados.geojson'
// Calles y ciudades de OpenStreetMap servidas gratis por OpenFreeMap (sin llave).
const BASEMAP = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' }
// Si el mapa base no carga, queda el mapa sencillo de estados que no depende de nadie.
const FALLBACK: StyleSpecification = {
  version: 8,
  sources: { states: { type: 'geojson', data: STATES_URL } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#eef1f6' } },
    { id: 'states-fill', type: 'fill', source: 'states', paint: { 'fill-color': '#ffffff' } },
    { id: 'states-line', type: 'line', source: 'states', paint: { 'line-color': '#c9cedb', 'line-width': 0.8 } },
  ],
}

const isDark = () => document.documentElement.dataset.mode === 'dark'

function weight(p: Point): number {
  return p.salesMxnMax ?? p.businesses * 1000
}

function pointsGeoJSON(points: Point[]) {
  return {
    type: 'FeatureCollection' as const,
    features: points.map((p, i) => ({
      type: 'Feature' as const,
      properties: { i, w: Math.sqrt(weight(p)) },
      geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
    })),
  }
}

function businessGeoJSON(list: Business[]) {
  return {
    type: 'FeatureCollection' as const,
    features: list.map((b, i) => ({
      type: 'Feature' as const,
      properties: { i },
      geometry: { type: 'Point' as const, coordinates: [b.lon, b.lat] },
    })),
  }
}

function paint(map: MlMap) {
  const sales = cssVarToRgb('--s5')
  const ink = cssVarToRgb('--ink')
  const halo = cssVarToRgb('--surface')
  if (map.getLayer('dots')) {
    map.setPaintProperty('dots', 'circle-color', sales)
    map.setPaintProperty('dots', 'circle-stroke-color', halo)
  }
  // El mapa de respaldo también sigue el tema.
  if (map.getLayer('bg')) map.setPaintProperty('bg', 'background-color', cssVarToRgb('--paper'))
  if (map.getLayer('states-fill')) map.setPaintProperty('states-fill', 'fill-color', halo)
  if (map.getLayer('states-line')) map.setPaintProperty('states-line', 'line-color', cssVarToRgb('--muted'))
  if (map.getLayer('biz')) {
    map.setPaintProperty('biz', 'circle-color', ink)
    map.setPaintProperty('biz', 'circle-stroke-color', halo)
  }
}

export function PointMap({ points, selected, onSelect, businesses = [] }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const latest = useRef({ points, onSelect, businesses })
  const [failed, setFailed] = useState(false)
  const [biz, setBiz] = useState<Business | null>(null)
  latest.current = { points, onSelect, businesses }

  useEffect(() => {
    let cancelled = false
    let observer: MutationObserver | null = null
    ;(async () => {
      try {
        const [ml, worker] = await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
          import('maplibre-gl/dist/maplibre-gl.css'),
        ])
        // MapLibre busca su worker junto a su módulo; Vite lo mueve, así que se le da la URL.
        ml.setWorkerUrl(worker.default)
        if (cancelled || !box.current) return
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        let dark = isDark()
        const map = new ml.Map({
          container: box.current,
          style: dark ? BASEMAP.dark : BASEMAP.light,
          bounds: MX_BOUNDS,
          fitBoundsOptions: { padding: 16 },
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          fadeDuration: reduce ? 0 : 300,
        })
        mapRef.current = map
        map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')

        // Solo un error antes del primer estilo cargado cambia al respaldo; un tile que falla después no.
        let usedFallback = false
        let styleReady = false
        map.on('error', () => {
          if (usedFallback || styleReady) return
          usedFallback = true
          map.setStyle(FALLBACK, { diff: false })
        })

        // Cada cambio de estilo (tema o respaldo, sin diff) borra las capas propias; se vuelven a poner.
        map.on('style.load', () => {
          styleReady = true
          map.addSource('pts', { type: 'geojson', data: pointsGeoJSON(latest.current.points) })
          map.addSource('bizs', { type: 'geojson', data: businessGeoJSON(latest.current.businesses) })
          map.addLayer({
            id: 'dots',
            type: 'circle',
            source: 'pts',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['get', 'w'], 0, 3, 100, 7, 1000, 18],
              'circle-opacity': 0.7,
              'circle-stroke-width': 1.5,
            },
          })
          map.addLayer({
            id: 'biz',
            type: 'circle',
            source: 'bizs',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3, 10, 6, 15, 9],
              'circle-stroke-width': 1.2,
            },
          })
          paint(map)
        })

        map.on('click', 'dots', (e) => {
          const i = e.features?.[0]?.properties?.i
          if (typeof i === 'number') latest.current.onSelect(latest.current.points[i] ?? null)
        })
        map.on('click', 'biz', (e) => {
          const i = e.features?.[0]?.properties?.i
          if (typeof i === 'number') setBiz(latest.current.businesses[i] ?? null)
        })
        for (const layer of ['dots', 'biz']) {
          map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer' })
          map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = '' })
        }

        observer = new MutationObserver(() => {
          if (isDark() !== dark && !usedFallback) {
            dark = isDark()
            map.setStyle(dark ? BASEMAP.dark : BASEMAP.light, { diff: false })
          } else if (map.isStyleLoaded()) {
            paint(map)
          }
        })
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode', 'data-contrast', 'style'] })
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
      observer?.disconnect()
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const src = mapRef.current?.getSource('pts') as GeoJSONSource | undefined
    src?.setData(pointsGeoJSON(points))
  }, [points])

  useEffect(() => {
    const src = mapRef.current?.getSource('bizs') as GeoJSONSource | undefined
    src?.setData(businessGeoJSON(businesses))
  }, [businesses])

  useEffect(() => {
    const map = mapRef.current
    const target = selected ?? biz
    if (!map || !target) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.easeTo({ center: [target.lon, target.lat], zoom: Math.max(map.getZoom(), biz ? 13 : 6), duration: reduce ? 0 : 600 })
  }, [selected, biz])

  const marks = [
    points.length ? `${formatInt(points.length)} ciudades marcadas con círculos de color según ventas estimadas` : '',
    businesses.length ? `${formatInt(businesses.length)} negocios marcados con puntos oscuros` : '',
  ].filter(Boolean)
  const label = `Mapa de México con calles${marks.length ? `: ${marks.join(' y ')}` : ''}. Las listas de la página tienen los mismos datos.`

  return (
    <div className="pointmap">
      <div ref={box} className="pointmap-canvas" role="img" aria-label={label} />
      {failed && <p className="pointmap-error">No se pudo cargar el mapa. Las listas de la página tienen los mismos datos.</p>}
      {selected && <PointCard point={selected} onClose={() => onSelect(null)} />}
      {!selected && biz && <BusinessCard business={biz} onClose={() => setBiz(null)} />}
    </div>
  )
}

function PointCard({ point, onClose }: { point: Point; onClose: () => void }) {
  const sales =
    point.salesMxnMin !== null && point.salesMxnMax !== null
      ? formatRangeMXN(point.salesMxnMin, point.salesMxnMax)
      : 'Sin registro'
  return (
    <section className="point-card" aria-live="polite" aria-label={`Detalle de ${point.name}`}>
      <button type="button" className="drawer-close" aria-label="Cerrar detalle" onClick={onClose}>×</button>
      <h3>{point.name}</h3>
      <p className="muted">{point.municipality}, {stateName(point.state)}</p>
      <dl>
        <dt>Ventas estimadas</dt><dd>{sales}</dd>
        <dt>Negocios (DENUE)</dt><dd>{formatInt(point.businesses)}</dd>
        <dt>Vendedores en línea</dt><dd>{formatInt(point.sellers)}</dd>
      </dl>
    </section>
  )
}

export function BusinessCard({ business: b, onClose }: { business: Business; onClose: () => void }) {
  return (
    <section className="point-card" aria-live="polite" aria-label={`Detalle de ${b.name}`}>
      <button type="button" className="drawer-close" aria-label="Cerrar detalle" onClick={onClose}>×</button>
      <h3>{b.name}</h3>
      <p className="muted">{b.city}, {stateName(b.state)}</p>
      <dl>
        <dt>Actividad</dt><dd>{b.activity || '—'}</dd>
        <dt>Tamaño</dt><dd>{b.size || '—'}</dd>
        <dt>Dirección</dt><dd>{b.address || '—'}</dd>
      </dl>
      <a className="chip" href={mapsUrl(b)} target="_blank" rel="noopener noreferrer">Ver en Google Maps</a>
    </section>
  )
}
