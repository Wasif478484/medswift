'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { AREAS } from '../data'
import type { AreaId } from '../data'
import {
  KARACHI_BOUNDS,
  KARACHI_CENTER,
  loadGoogleMaps,
  nearestArea,
  withinKarachi,
} from '../maps/loadGoogleMaps'

export interface PickedAddress {
  addressLine: string
  area: AreaId
  lat: number | null
  lng: number | null
}

function clampToKarachi(point: { lat: number; lng: number }) {
  return {
    lat: Math.min(KARACHI_BOUNDS.north, Math.max(KARACHI_BOUNDS.south, point.lat)),
    lng: Math.min(KARACHI_BOUNDS.east, Math.max(KARACHI_BOUNDS.west, point.lng)),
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
  const mapInstanceRef = useRef<any>(null)
  const markerRef = useRef<any>(null)
  const onChangeRef = useRef(onChange)
  const valueRef = useRef(value)
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'unavailable'>('loading')

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])
  useEffect(() => {
    valueRef.current = value
  }, [value])

  // Mount once: the map, marker and autocomplete are imperative Google objects.
  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined

    void loadGoogleMaps().then((api) => {
      if (cancelled) return
      const maps = api?.maps
      if (!maps || !mapDivRef.current) {
        setMapState('unavailable')
        return
      }

      const current = valueRef.current
      const start =
        current.lat !== null && current.lng !== null
          ? { lat: current.lat, lng: current.lng }
          : KARACHI_CENTER
      const map = new maps.Map(mapDivRef.current, {
        center: start,
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      })
      const marker = new maps.Marker({ map, position: start, draggable: true })
      const geocoder = new maps.Geocoder()
      const listeners: { remove: () => void }[] = []
      mapInstanceRef.current = map
      markerRef.current = marker

      const applyPoint = (raw: { lat: number; lng: number }) => {
        const point = withinKarachi(raw) ? raw : clampToKarachi(raw)
        marker.setPosition(point)
        map.panTo(point)
        const area = nearestArea(point)
        geocoder.geocode({ location: point }, (results: any[] | null, status: string) => {
          const addressLine =
            status === 'OK' && results?.[0]?.formatted_address
              ? String(results[0].formatted_address)
              : valueRef.current.addressLine
          onChangeRef.current({
            ...valueRef.current,
            addressLine,
            area,
            lat: point.lat,
            lng: point.lng,
          })
        })
      }

      listeners.push(
        maps.event.addListener(marker, 'dragend', (event: any) => {
          const position = event?.latLng ?? marker.getPosition()
          if (position) applyPoint({ lat: position.lat(), lng: position.lng() })
        }),
      )

      const input = document.getElementById(`${uid}-address-line`)
      if (maps.places?.Autocomplete && input instanceof HTMLInputElement) {
        const autocomplete = new maps.places.Autocomplete(input, {
          componentRestrictions: { country: 'pk' },
          fields: ['formatted_address', 'geometry'],
        })
        listeners.push(
          maps.event.addListener(autocomplete, 'place_changed', () => {
            const place = autocomplete.getPlace()
            const location = place?.geometry?.location
            if (!location) {
              onChangeRef.current({ ...valueRef.current, addressLine: input.value })
              return
            }
            const raw = { lat: location.lat(), lng: location.lng() }
            const point = withinKarachi(raw) ? raw : clampToKarachi(raw)
            marker.setPosition(point)
            map.panTo(point)
            onChangeRef.current({
              ...valueRef.current,
              addressLine: place.formatted_address ?? input.value,
              area: nearestArea(point),
              lat: point.lat,
              lng: point.lng,
            })
          }),
        )
      }

      setMapState('ready')
      cleanup = () => {
        for (const listener of listeners) listener.remove()
        mapInstanceRef.current = null
        markerRef.current = null
      }
    })

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [uid])

  // External value changes (e.g. picking a saved address) move the pin too.
  useEffect(() => {
    const marker = markerRef.current
    const map = mapInstanceRef.current
    if (!marker || !map || value.lat === null || value.lng === null) return
    const position = marker.getPosition()
    if (position && position.lat() === value.lat && position.lng() === value.lng) return
    const point = { lat: value.lat, lng: value.lng }
    marker.setPosition(point)
    map.panTo(point)
  }, [value.lat, value.lng])

  const inputId = `${uid}-address-line`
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
          role="application"
          aria-label="Delivery location map"
          style={{
            height: 220,
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--line)',
            overflow: 'hidden',
          }}
        />
      ) : (
        <p className="panel-sub" role="status" style={{ margin: 0 }}>
          Map search is unavailable in this environment. Enter your address below.
        </p>
      )}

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
