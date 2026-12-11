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

export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
export const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors'
export const PHOTON_URL = 'https://photon.komoot.io/api/'
export const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse'
export const OSRM_ROUTE_URL = 'https://router.project-osrm.org/route/v1/driving'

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

// Plain Google Maps link: no API key required.
export function mapsDirectionsUrl(destination: string | LatLng) {
  const target = typeof destination === 'string' ? destination : `${destination.lat},${destination.lng}`
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}`
}

export function photonUrl(query: string) {
  const params = new URLSearchParams({
    q: query,
    lat: String(KARACHI_CENTER.lat),
    lon: String(KARACHI_CENTER.lng),
    limit: '5',
  })
  return `${PHOTON_URL}?${params.toString()}`
}

export function nominatimReverseUrl(point: LatLng) {
  const params = new URLSearchParams({ format: 'json', lat: String(point.lat), lon: String(point.lng) })
  return `${NOMINATIM_REVERSE_URL}?${params.toString()}`
}
