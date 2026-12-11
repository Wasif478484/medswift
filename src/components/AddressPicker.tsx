'use client'

import { useEffect, useId, useRef, useState } from 'react'
import type { Map as LeafletMap, Marker as LeafletMarker } from 'leaflet'
import { AREAS } from '../data'
import type { AreaId } from '../data'
import {
  KARACHI_BOUNDS,
  KARACHI_CENTER,
  nearestArea,
  nominatimReverseUrl,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  photonUrl,
  withinKarachi,
} from '../maps/geo'

export interface PickedAddress {
  addressLine: string
  area: AreaId
  lat: number | null
  lng: number | null
}

interface SearchResult {
  label: string
  lat: number
  lng: number
}

function clampToKarachi(point: { lat: number; lng: number }) {
  return {
    lat: Math.min(KARACHI_BOUNDS.north, Math.max(KARACHI_BOUNDS.south, point.lat)),
    lng: Math.min(KARACHI_BOUNDS.east, Math.max(KARACHI_BOUNDS.west, point.lng)),
  }
}

function featureToResult(feature: unknown): SearchResult | null {
  const item = feature as {
    geometry?: { coordinates?: [number, number] }
    properties?: Record<string, unknown>
  }
  const coordinates = item?.geometry?.coordinates
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null
  const props = item.properties ?? {}
  const label = [props.name, props.street, props.housenumber, props.district, props.city, props.postcode]
    .filter((part) => typeof part === 'string' && part.trim())
    .join(', ')
  return {
    label: label || 'Dropped pin',
    lat: coordinates[1],
    lng: coordinates[0],
  }
}

async function reverseGeocode(point: { lat: number; lng: number }): Promise<string> {
  try {
    const res = await fetch(nominatimReverseUrl(point), { headers: { Accept: 'application/json' } })
    if (!res.ok) return ''
    const data = (await res.json()) as { display_name?: string }
    return typeof data.display_name === 'string' ? data.display_name : ''
  } catch {
    return ''
  }
}

export function AddressPicker({
  value,
  onChange,
}: {
  value: PickedAddress
  onChange: (next: PickedAddress) => void
}) {
  const uid = useId()
  const mapDivRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markerRef = useRef<LeafletMarker | null>(null)
  const onChangeRef = useRef(onChange)
  const valueRef = useRef(value)
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])
  useEffect(() => {
    valueRef.current = value
  }, [value])

  // Mount Leaflet + OpenStreetMap tiles once; the marker is draggable within Karachi.
  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined

    void import('leaflet').then((mod) => {
      if (cancelled || !mapDivRef.current) return
      const L = ((mod as unknown as { default?: typeof import('leaflet') }).default ??
        mod) as typeof import('leaflet')

      const current = valueRef.current
      const start =
        current.lat !== null && current.lng !== null
          ? { lat: current.lat, lng: current.lng }
          : KARACHI_CENTER
      const map = L.map(mapDivRef.current, { center: [start.lat, start.lng], zoom: 12 })
      L.tileLayer(OSM_TILE_URL, { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(map)
      const icon = L.divIcon({ className: 'map-pin', iconSize: [18, 18], iconAnchor: [9, 9] })
      const marker = L.marker([start.lat, start.lng], { draggable: true, icon }).addTo(map)
      mapRef.current = map
      markerRef.current = marker

      const applyPoint = async (raw: { lat: number; lng: number }) => {
        const point = withinKarachi(raw) ? raw : clampToKarachi(raw)
        marker.setLatLng([point.lat, point.lng])
        map.panTo([point.lat, point.lng])
        const addressLine = (await reverseGeocode(point)) || valueRef.current.addressLine
        onChangeRef.current({
          ...valueRef.current,
          addressLine,
          area: nearestArea(point),
          lat: point.lat,
          lng: point.lng,
        })
      }

      marker.on('dragend', () => {
        const position = marker.getLatLng()
        void applyPoint({ lat: position.lat, lng: position.lng })
      })
      map.on('click', (event: { latlng: { lat: number; lng: number } }) => {
        void applyPoint({ lat: event.latlng.lat, lng: event.latlng.lng })
      })

      setMapState('ready')
      cleanup = () => {
        map.remove()
        mapRef.current = null
        markerRef.current = null
      }
    }).catch(() => {
      if (!cancelled) setMapState('unavailable')
    })

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [uid])

  // Debounced Photon search; OSM data only, no API key.
  useEffect(() => {
    const q = query.trim()
    if (q.length < 3) {
      setResults([])
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      fetch(photonUrl(q), { signal: controller.signal, headers: { Accept: 'application/json' } })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { features?: unknown[] } | null) => {
          setResults((data?.features ?? []).map(featureToResult).filter((item): item is SearchResult => !!item))
        })
        .catch(() => {})
        .finally(() => setSearching(false))
    }, 350)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  // External value changes (saved address, manual coordinates) move the pin too.
  useEffect(() => {
    if (value.lat === null || value.lng === null) return
    const marker = markerRef.current
    const map = mapRef.current
    if (!marker || !map) return
    const position = marker.getLatLng()
    if (position.lat === value.lat && position.lng === value.lng) return
    marker.setLatLng([value.lat, value.lng])
    map.panTo([value.lat, value.lng])
  }, [value.lat, value.lng])

  const chooseResult = (result: SearchResult) => {
    setQuery(result.label)
    setResults([])
    const point = clampToKarachi(result)
    markerRef.current?.setLatLng([point.lat, point.lng])
    mapRef.current?.panTo([point.lat, point.lng])
    onChange({
      ...value,
      addressLine: result.label,
      area: nearestArea(point),
      lat: point.lat,
      lng: point.lng,
    })
  }

  const inputId = `${uid}-address-line`
  const searchId = `${uid}-search`
  const areaId = `${uid}-area`
  const latId = `${uid}-lat`
  const lngId = `${uid}-lng`

  const setCoords = (patch: Partial<Pick<PickedAddress, 'lat' | 'lng'>>) => {
    const lat = patch.lat !== undefined ? patch.lat : value.lat
    const lng = patch.lng !== undefined ? patch.lng : value.lng
    if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng))) return
    onChange({ ...value, ...patch })
  }

  const clampCoords = () => {
    if (value.lat === null || value.lng === null) return
    const point = clampToKarachi({ lat: value.lat, lng: value.lng })
    if (point.lat !== value.lat || point.lng !== value.lng) {
      onChange({ ...value, ...point, area: nearestArea(point) })
    }
  }

  const fieldStyle = { width: '100%' } as const
  const labelStyle = { display: 'grid', gap: 6, fontSize: '0.8125rem', fontWeight: 600 } as const

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {mapState !== 'unavailable' ? (
        <div
          ref={mapDivRef}
          className="leaflet-map"
          role="application"
          aria-label="Delivery location map"
        />
      ) : (
        <p className="panel-sub" role="status" style={{ margin: 0 }}>
          Map search is unavailable in this environment. Enter your address below.
        </p>
      )}

      <label htmlFor={searchId} style={labelStyle}>
        Search address
        <input
          id={searchId}
          type="search"
          className="field-input"
          style={fieldStyle}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Street, area or landmark in Karachi"
          autoComplete="off"
        />
      </label>
      {searching ? <p className="panel-sub" role="status" style={{ margin: 0 }}>Searching…</p> : null}
      {results.length > 0 ? (
        <ul className="map-search-results">
          {results.map((result) => (
            <li key={`${result.lat},${result.lng},${result.label}`}>
              <button type="button" className="text-link" onClick={() => chooseResult(result)}>
                {result.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <label htmlFor={inputId} style={labelStyle}>
        Street address
        <input
          id={inputId}
          type="text"
          className="field-input"
          style={fieldStyle}
          value={value.addressLine}
          onChange={(event) => onChange({ ...value, addressLine: event.target.value })}
          placeholder="House 12, Street 4, Block 6"
          autoComplete="street-address"
        />
      </label>

      <label htmlFor={areaId} style={labelStyle}>
        Area
        <select
          id={areaId}
          className="field-input"
          style={fieldStyle}
          value={value.area}
          onChange={(event) => onChange({ ...value, area: event.target.value as AreaId })}
        >
          {AREAS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <label htmlFor={latId} style={labelStyle}>
          Latitude (optional)
          <input
            id={latId}
            type="number"
            inputMode="decimal"
            step="any"
            min={KARACHI_BOUNDS.south}
            max={KARACHI_BOUNDS.north}
            className="field-input"
            style={fieldStyle}
            value={value.lat ?? ''}
            onChange={(event) =>
              setCoords({ lat: event.target.value === '' ? null : Number(event.target.value) })
            }
            onBlur={clampCoords}
          />
        </label>
        <label htmlFor={lngId} style={labelStyle}>
          Longitude (optional)
          <input
            id={lngId}
            type="number"
            inputMode="decimal"
            step="any"
            min={KARACHI_BOUNDS.west}
            max={KARACHI_BOUNDS.east}
            className="field-input"
            style={fieldStyle}
            value={value.lng ?? ''}
            onChange={(event) =>
              setCoords({ lng: event.target.value === '' ? null : Number(event.target.value) })
            }
            onBlur={clampCoords}
          />
        </label>
      </div>
    </div>
  )
}
