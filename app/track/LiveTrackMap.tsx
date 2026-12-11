'use client'

import { useEffect, useRef, useState } from 'react'
import type { Map as LeafletMap, Marker as LeafletMarker, Polyline as LeafletPolyline } from 'leaflet'
import { RouteMap } from '../../src/components'
import { KARACHI_CENTER, mapsDirectionsUrl, OSM_ATTRIBUTION, OSM_TILE_URL } from '../../src/maps/geo'
import type { LatLng } from '../../src/maps/geo'
import { fallbackRoute, osrmUrl, parseOsrmRoute } from '../../src/maps/route'
import type { RouteResult } from '../../src/maps/route'
import { mapPoints, polylinePath } from '../../src/track'

export type TrackOrder = {
  status: number
  pharmacy: { name: string; address?: string } | null
  area?: string
  deliveryAddress?: { addressLine?: string } | null
  pharmacyLocation?: (LatLng & { name: string; address: string }) | null
  customerLocation?: LatLng | null
  riderLocation?: (LatLng & { updatedAt?: string | null }) | null
  etaMin?: number | null
}

const PIN_LABEL = {
  pharmacy: 'Pharmacy',
  customer: 'Delivery address',
  rider: 'Rider',
} as const

function cssVar(element: HTMLElement, name: string): string {
  return getComputedStyle(element).getPropertyValue(name).trim()
}

export function LiveTrackMap({ order }: { order: TrackOrder | null }) {
  const [mapReady, setMapReady] = useState(false)
  const [route, setRoute] = useState<RouteResult | null>(null)
  const mapEl = useRef<HTMLDivElement | null>(null)
  const map = useRef<LeafletMap | null>(null)
  const markers = useRef<Record<string, LeafletMarker>>({})
  const line = useRef<LeafletPolyline | null>(null)
  const fitted = useRef('')
  const lastRouteSignature = useRef('')

  const pins = mapPoints(order ?? {})
  const inputPath = polylinePath(pins)

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined
    void import('leaflet').then((mod) => {
      if (cancelled || !mapEl.current) return
      const L = ((mod as unknown as { default?: typeof import('leaflet') }).default ??
        mod) as typeof import('leaflet')
      const instance = L.map(mapEl.current, { center: [KARACHI_CENTER.lat, KARACHI_CENTER.lng], zoom: 12 })
      L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(instance)
      map.current = instance
      setMapReady(true)
      cleanup = () => {
        instance.remove()
        map.current = null
        markers.current = {}
        line.current = null
      }
    }).catch(() => {})
    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [])

  // Road polyline + ETA from OSRM; fall back to straight line + Haversine.
  useEffect(() => {
    const signature = inputPath.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join('|')
    if (signature === lastRouteSignature.current) return
    lastRouteSignature.current = signature
    if (inputPath.length < 2) {
      setRoute(null)
      return
    }
    setRoute(fallbackRoute(inputPath))
    const controller = new AbortController()
    const url = osrmUrl(inputPath)
    if (!url) return
    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const parsed = parseOsrmRoute(json)
        if (parsed) setRoute(parsed)
      })
      .catch(() => {})
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputPath.map((p) => `${p.lat},${p.lng}`).join('|')])

  useEffect(() => {
    if (!mapReady || !map.current) return
    const instance = map.current
    void import('leaflet').then((mod) => {
      const L = ((mod as unknown as { default?: typeof import('leaflet') }).default ??
        mod) as typeof import('leaflet')
      if (!map.current) return
      const iconFor = (kind: string) =>
        L.divIcon({ className: `map-pin map-pin--${kind}`, iconSize: [18, 18], iconAnchor: [9, 9] })

      for (const kind of ['pharmacy', 'customer', 'rider'] as const) {
        const position = pins[kind]
        const existing = markers.current[kind]
        if (!position) {
          existing?.remove()
          delete markers.current[kind]
        } else if (existing) {
          existing.setLatLng([position.lat, position.lng])
        } else {
          markers.current[kind] = L.marker([position.lat, position.lng], { icon: iconFor(kind) })
            .addTo(instance)
            .bindTooltip(PIN_LABEL[kind], { direction: 'top' })
        }
      }

      const path = route?.path ?? inputPath
      if (path.length > 1) {
        const color = cssVar(mapEl.current!, '--brand') || undefined
        if (line.current) {
          line.current.setLatLngs(path.map((p) => [p.lat, p.lng] as [number, number]))
        } else {
          line.current = L.polyline(path.map((p) => [p.lat, p.lng] as [number, number]), {
            weight: 5,
            opacity: 0.85,
            ...(color ? { color } : {}),
          }).addTo(instance)
        }
      } else {
        line.current?.remove()
        line.current = null
      }

      const signature = path.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join('|')
      if (signature !== fitted.current) {
        fitted.current = signature
        if (path.length === 0) {
          instance.setView([KARACHI_CENTER.lat, KARACHI_CENTER.lng], 12)
        } else if (path.length === 1) {
          instance.setView([path[0].lat, path[0].lng], 14)
        } else {
          instance.fitBounds(path.map((p) => [p.lat, p.lng]), { padding: [40, 40] })
        }
      }
    })
  }, [mapReady, pins, route, inputPath])

  const pinLabels = [
    pins.pharmacy ? `Pharmacy${order?.pharmacy?.name ? ` (${order.pharmacy.name})` : ''}` : null,
    pins.customer ? 'Delivery address' : null,
    pins.rider ? 'Rider position' : null,
  ].filter(Boolean)
  const mapLabel = pinLabels.length
    ? `Order map with pins: ${pinLabels.join(', ')}.`
    : 'Order map with no location pins yet.'

  const pharmacyAddress = order?.pharmacyLocation?.address ?? order?.pharmacy?.address
  const customerAddress = order?.deliveryAddress?.addressLine
  const progress = Math.min(100, ((order?.status ?? 0) / 5) * 100)
  const etaMin = route?.etaMin ?? order?.etaMin

  return (
    <div className="map-card">
      {mapReady ? (
        <div ref={mapEl} className="leaflet-map" role="img" aria-label={mapLabel} />
      ) : (
        <RouteMap
          progress={progress}
          startLabel={order?.pharmacy?.name ?? 'Pharmacy'}
          endLabel={customerAddress ?? 'Your address'}
        />
      )}
      <div className="map-card-foot">
        <p className="track-note" style={{ padding: 0 }}>
          {mapReady ? mapLabel : 'Map loading. '}
          {etaMin != null ? `Estimated arrival ~${etaMin} min (estimate, not a promise).` : ''}
        </p>
        <div className="map-card-actions">
          {pharmacyAddress ? (
            <a className="btn btn-ghost btn-sm" href={mapsDirectionsUrl(pharmacyAddress)} target="_blank" rel="noreferrer">
              Pharmacy directions
            </a>
          ) : null}
          {customerAddress ? (
            <a className="btn btn-ghost btn-sm" href={mapsDirectionsUrl(customerAddress)} target="_blank" rel="noreferrer">
              Delivery address
            </a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
