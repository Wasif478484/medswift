import { estimateEtaMin, haversineKm } from '../pricing'
import { OSRM_ROUTE_URL } from './geo'
import type { LatLng } from './geo'

export interface RouteResult {
  path: LatLng[]
  distanceKm: number
  etaMin: number
  source: 'osrm' | 'fallback'
}

interface OsrmResponse {
  routes?: {
    distance?: number
    duration?: number
    geometry?: { coordinates?: [number, number][] }
  }[]
}

export function osrmUrl(points: LatLng[]): string | null {
  if (points.length < 2) return null
  const coords = points.map((point) => `${point.lng},${point.lat}`).join(';')
  return `${OSRM_ROUTE_URL}/${coords}?overview=full&geometries=geojson`
}

export function parseOsrmRoute(json: unknown): RouteResult | null {
  const route = (json as OsrmResponse)?.routes?.[0]
  const coordinates = route?.geometry?.coordinates
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null
  // OSRM returns GeoJSON as [longitude, latitude]; Leaflet expects the reverse.
  const path = coordinates.map(([lng, lat]) => ({ lat, lng }))
  const distanceKm =
    typeof route?.distance === 'number' ? Math.round(route.distance / 100) / 10 : pathDistanceKm(path)
  const etaMin =
    typeof route?.duration === 'number' ? Math.max(1, Math.round(route.duration / 60)) : estimateEtaMin(distanceKm)
  return { path, distanceKm, etaMin, source: 'osrm' }
}

export function pathDistanceKm(path: LatLng[]): number {
  let km = 0
  for (let i = 1; i < path.length; i++) km += haversineKm(path[i - 1], path[i])
  return Math.round(km * 10) / 10
}

// Straight-line polyline + Haversine ETA when OSRM is unreachable.
export function fallbackRoute(points: LatLng[]): RouteResult | null {
  if (points.length < 2) return null
  const distanceKm = pathDistanceKm(points)
  return { path: points, distanceKm, etaMin: estimateEtaMin(distanceKm), source: 'fallback' }
}
