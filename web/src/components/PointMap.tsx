import { useEffect, useRef, useState } from 'react'
import type { Map as MlMap, GeoJSONSource } from 'maplibre-gl'
import type { Point } from '../data/types'
import { cssVarToRgb } from '../lib/cssColor'
import { formatInt, formatRangeMXN } from '../lib/money'
import { stateName } from '../lib/states'

type Props = { points: Point[]; selected: Point | null; onSelect: (p: Point | null) => void }

const MX_BOUNDS: [[number, number], [number, number]] = [[-118.6, 14.3], [-86.5, 32.9]]
const STATES_URL = './data/mx-estados.geojson'

function weight(p: Point): number {
  return p.salesMxnMax ?? p.businesses * 1000
}

function toGeoJSON(points: Point[]) {
  return {
    type: 'FeatureCollection' as const,
    features: points.map((p, i) => ({
      type: 'Feature' as const,
      id: i,
      properties: { i, w: Math.sqrt(weight(p)) },
      geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
    })),
  }
}

function themeColors() {
  return {
    land: cssVarToRgb('--surface'),
    border: cssVarToRgb('--line'),
    water: cssVarToRgb('--paper'),
    dot: cssVarToRgb('--s5'),
    halo: cssVarToRgb('--surface'),
  }
}

function paint(map: MlMap) {
  const c = themeColors()
  map.setPaintProperty('bg', 'background-color', c.water)
  map.setPaintProperty('states-fill', 'fill-color', c.land)
  map.setPaintProperty('states-line', 'line-color', c.border)
  map.setPaintProperty('dots', 'circle-color', c.dot)
  map.setPaintProperty('dots', 'circle-stroke-color', c.halo)
}

export function PointMap({ points, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const latest = useRef({ points, onSelect })
  const [failed, setFailed] = useState(false)
  latest.current = { points, onSelect }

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
        const map = new ml.Map({
          container: box.current,
          style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background' }] },
          bounds: MX_BOUNDS,
          fitBoundsOptions: { padding: 16 },
          attributionControl: { compact: true, customAttribution: 'Límites: Natural Earth' },
          dragRotate: false,
          pitchWithRotate: false,
          fadeDuration: reduce ? 0 : 300,
        })
        mapRef.current = map
        map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
        map.on('load', () => {
          map.addSource('states', { type: 'geojson', data: STATES_URL })
          map.addSource('pts', { type: 'geojson', data: toGeoJSON(latest.current.points) })
          map.addLayer({ id: 'states-fill', type: 'fill', source: 'states' })
          map.addLayer({ id: 'states-line', type: 'line', source: 'states', paint: { 'line-width': 0.8 } })
          map.addLayer({
            id: 'dots',
            type: 'circle',
            source: 'pts',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['get', 'w'], 0, 3, 100, 7, 1000, 18],
              'circle-opacity': 0.78,
              'circle-stroke-width': 1.5,
            },
          })
          paint(map)
          map.on('click', 'dots', (e) => {
            const i = e.features?.[0]?.properties?.i
            if (typeof i === 'number') latest.current.onSelect(latest.current.points[i] ?? null)
          })
          map.on('mouseenter', 'dots', () => { map.getCanvas().style.cursor = 'pointer' })
          map.on('mouseleave', 'dots', () => { map.getCanvas().style.cursor = '' })
        })
        observer = new MutationObserver(() => map.isStyleLoaded() && paint(map))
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
    src?.setData(toGeoJSON(points))
  }, [points])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !selected) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    map.easeTo({ center: [selected.lon, selected.lat], zoom: Math.max(map.getZoom(), 6), duration: reduce ? 0 : 600 })
  }, [selected])

  const label = `Mapa de México con ${formatInt(points.length)} lugares marcados; el tamaño del punto indica las ventas estimadas. La lista junto al mapa tiene los mismos datos.`

  return (
    <div className="pointmap">
      <div ref={box} className="pointmap-canvas" role="img" aria-label={label} />
      {failed && <p className="pointmap-error">No se pudo cargar el mapa. La lista de lugares tiene los mismos datos.</p>}
      {selected && <PointCard point={selected} onClose={() => onSelect(null)} />}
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
