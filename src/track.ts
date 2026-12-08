import { estimateEtaMin, haversineKm, isValidCoords } from './pricing'

export interface LatLng {
  lat: number
  lng: number
}

export interface TrackMapPoints {
  pharmacy: LatLng | null
  customer: LatLng | null
  rider: LatLng | null
}

export interface TrackOrderLocations {
  pharmacyLocation?: LatLng | null
  customerLocation?: LatLng | null
  riderLocation?: LatLng | null
}

function toPoint(value: unknown): LatLng | null {
  return isValidCoords(value) ? { lat: value.lat, lng: value.lng } : null
}

// The OTP is for the customer or whoever holds the tracking token, never staff alone.
export function canSeeOtp(input: {
  token?: string | null
  orderToken?: string | null
  callerEmail?: string | null
  orderEmail?: string | null
}): boolean {
  if (input.token && input.orderToken && input.token === input.orderToken) return true
  return Boolean(input.callerEmail && input.orderEmail && input.callerEmail === input.orderEmail)
}

// Estimate only, and only from two real positions.
export function etaForOrder(input: {
  rider?: LatLng | null
  customer?: LatLng | null
}): number | null {
  if (!isValidCoords(input.rider) || !isValidCoords(input.customer)) return null
  return estimateEtaMin(haversineKm(input.rider, input.customer))
}

export function mapPoints(order: TrackOrderLocations): TrackMapPoints {
  return {
    pharmacy: toPoint(order.pharmacyLocation),
    customer: toPoint(order.customerLocation),
    rider: toPoint(order.riderLocation),
  }
}

// Straight-line fallback path in travel order; a missing rider just shortens it.
export function polylinePath(points: TrackMapPoints): LatLng[] {
  return [points.pharmacy, points.rider, points.customer].filter(
    (point): point is LatLng => point !== null,
  )
}
