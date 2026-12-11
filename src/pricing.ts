import { deliveryFee, freeDeliveryOver } from './data'

// A rider may hold at most this much collected COD cash before an admin settles it.
export const MAX_RIDER_CASH_IN_HAND = 15000

export interface Coords {
  lat: number
  lng: number
}

export function isValidCoords(value: unknown): value is Coords {
  const coords = value as Coords | null
  return (
    !!coords &&
    typeof coords.lat === 'number' &&
    typeof coords.lng === 'number' &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat >= -90 &&
    coords.lat <= 90 &&
    coords.lng >= -180 &&
    coords.lng <= 180
  )
}

export function haversineKm(a: Coords, b: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 10) / 10
}

// Pricing is only distance-based when a real distance exists; otherwise keep the flat fee.
export function deliveryFeeFor(distanceKm: number | null, subtotal: number): number {
  if (subtotal >= freeDeliveryOver) return 0
  if (distanceKm === null) return deliveryFee
  const base = 50
  const perKm = 15
  const included = 3
  const extra = Math.max(0, Math.ceil(distanceKm) - included)
  return base + extra * perKm
}

// Rider pay is never invented for an unknown distance.
export function riderPayoutFor(distanceKm: number | null): number {
  if (distanceKm === null) return 0
  return 80 + Math.round(distanceKm * 15)
}

export function estimateEtaMin(distanceKm: number): number {
  return Math.max(10, Math.round(12 + distanceKm * 4))
}
