'use client'

import { useEffect, useRef, useState } from 'react'
import { RouteMap } from '../../src/components'
import {
  KARACHI_CENTER,
  loadGoogleMaps,
  mapsDirectionsUrl,
} from '../../src/maps/loadGoogleMaps'
import type { GoogleMapsApi, LatLng } from '../../src/maps/loadGoogleMaps'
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
  const [api, setApi] = useState<GoogleMapsApi | null | undefined>(undefined)
  const mapEl = useRef<HTMLDivElement | null>(null)
  const map = useRef<any>(null)
  const markers = useRef<Record<string, any>>({})
  const line = useRef<any>(null)
  const fitted = useRef<string>('')

  useEffect(() => {
    let active = true
    loadGoogleMaps().then((loaded) => {
      if (active) setApi(loaded)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!api || !mapEl.current) return
    const maps = api.maps
    if (!map.current) {
      map.current = new maps.Map(mapEl.current, {
        center: KARACHI_CENTER,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      })
    }

    const points = mapPoints(order ?? {})
    for (const kind of ['pharmacy', 'customer', 'rider'] as const) {
      const position = points[kind]
      const marker = markers.current[kind]
      if (!position) {
        marker?.setMap(null)
        delete markers.current[kind]
      } else if (marker) {
        marker.setPosition(position)
      } else {
        markers.current[kind] = new maps.Marker({
          map: map.current,
          position,
          title: PIN_LABEL[kind],
        })
      }
    }

    const path = polylinePath(points)
    if (path.length > 1) {
      if (line.current) {
        line.current.setPath(path)
      } else {
        const routeColor = cssVar(mapEl.current, '--brand')
        line.current = new maps.Polyline({
          map: map.current,
          path,
          strokeOpacity: 0.85,
          strokeWeight: 5,
          ...(routeColor ? { strokeColor: routeColor } : {}),
        })
      }
    } else {
      line.current?.setMap(null)
      line.current = null
    }

    // Re-fit only when the shape of the route actually changed, not on every poll.
    const signature = path.map((point) => `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`).join('|')
    if (signature !== fitted.current) {
      fitted.current = signature
      if (path.length === 0) {
        map.current.setCenter(KARACHI_CENTER)
        map.current.setZoom(12)
      } else if (path.length === 1) {
        map.current.setCenter(path[0])
        map.current.setZoom(14)
      } else {
        const bounds = new maps.LatLngBounds()
        for (const point of path) bounds.extend(point)
        map.current.fitBounds(bounds, 48)
      }
    }
  }, [api, order])

  const pins = mapPoints(order ?? {})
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

  return (
    <div className="map-card">
      {api ? (
        <div ref={mapEl} className="route-map" role="img" aria-label={mapLabel} />
      ) : (
        <RouteMap
          progress={progress}
          startLabel={order?.pharmacy?.name ?? 'Pharmacy'}
          endLabel={customerAddress ?? 'Your address'}
        />
      )}
      <div className="map-card-foot">
        <p className="track-note" style={{ padding: 0 }}>
          {api ? mapLabel : 'Live map unavailable. '}
          {order?.etaMin != null
            ? `Estimated arrival ~${order.etaMin} min (estimate, not a promise).`
            : ''}
        </p>
        <div className="map-card-actions">
          {pharmacyAddress ? (
            <a
              className="btn btn-ghost btn-sm"
              href={mapsDirectionsUrl(pharmacyAddress)}
              target="_blank"
              rel="noreferrer"
            >
              Pharmacy directions
            </a>
          ) : null}
          {customerAddress ? (
            <a
              className="btn btn-ghost btn-sm"
              href={mapsDirectionsUrl(customerAddress)}
              target="_blank"
              rel="noreferrer"
            >
              Delivery address
            </a>
          ) : null}
        </div>
      </div>
    </div>
  )
}
