'use client'

import type { AreaId } from '../data'

export interface LatLng {
  lat: number
  lng: number
}

// Approximate area centers used only to pick an AreaId for a dropped pin.
export const AREA_CENTERS: Record<AreaId, LatLng> = {
  gulshan: { lat: 24.9205, lng: 67.0971 },
  dha: { lat: 24.8029, lng: 67.0626 },
  clifton: { lat: 24.8138, lng: 67.03 },
}

export const KARACHI_CENTER: LatLng = { lat: 24.8607, lng: 67.0011 }

// Karachi metropolitan bounds; the pin is clamped to this box.
export const KARACHI_BOUNDS = { north: 25.05, south: 24.65, east: 67.4, west: 66.75 }

export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ''

export function withinKarachi(point: LatLng): boolean {
  return (
    point.lat <= KARACHI_BOUNDS.north &&
    point.lat >= KARACHI_BOUNDS.south &&
    point.lng <= KARACHI_BOUNDS.east &&
    point.lng >= KARACHI_BOUNDS.west
  )
}

export function nearestArea(point: LatLng): AreaId {
  let best: AreaId = 'gulshan'
  let bestKm = Infinity
  for (const [id, center] of Object.entries(AREA_CENTERS) as [AreaId, LatLng][]) {
    const km = Math.hypot(center.lat - point.lat, center.lng - point.lng)
    if (km < bestKm) {
      bestKm = km
      best = id
    }
  }
  return best
}

export function mapsDirectionsUrl(destination: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}

// Minimal shape we use; avoids a new @types dependency.
export interface GoogleMapsApi {
  maps: any
}

declare global {
  interface Window {
    google?: GoogleMapsApi
  }
}

let loader: Promise<GoogleMapsApi | null> | undefined

export function loadGoogleMaps(): Promise<GoogleMapsApi | null> {
  if (typeof window === 'undefined' || !GOOGLE_MAPS_API_KEY) return Promise.resolve(null)
  if (window.google?.maps) return Promise.resolve(window.google)
  if (!loader) {
    loader = new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-medswift-maps]')
      if (existing) {
        existing.addEventListener('load', () => resolve(window.google ?? null))
        existing.addEventListener('error', () => resolve(null))
        return
      }
      const script = document.createElement('script')
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&libraries=places&loading=async`
      script.async = true
      script.defer = true
      script.dataset.medswiftMaps = 'true'
      script.onload = () => resolve(window.google ?? null)
      script.onerror = () => resolve(null)
      document.head.appendChild(script)
    })
  }
  return loader
}
