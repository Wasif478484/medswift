import test from 'node:test'
import assert from 'node:assert/strict'
import {
  KARACHI_CENTER,
  mapsDirectionsUrl,
  nearestArea,
  nominatimReverseUrl,
  photonUrl,
  withinKarachi,
} from '../src/maps/geo.ts'
import { fallbackRoute, osrmUrl, parseOsrmRoute, pathDistanceKm } from '../src/maps/route.ts'

test('osm helpers build keyless URLs', () => {
  const photon = photonUrl('Block 6 Gulshan')
  assert.ok(photon.startsWith('https://photon.komoot.io/api/?'))
  assert.ok(photon.includes(`lat=${KARACHI_CENTER.lat}`))
  assert.ok(photon.includes(`lon=${KARACHI_CENTER.lng}`))
  assert.ok(photon.includes('limit=5'))
  assert.ok(photon.includes('q=Block+6+Gulshan'))

  const reverse = nominatimReverseUrl({ lat: 24.9, lng: 67.1 })
  assert.ok(reverse.startsWith('https://nominatim.openstreetmap.org/reverse?'))
  assert.ok(reverse.includes('format=json'))
  assert.ok(reverse.includes('lat=24.9'))
  assert.ok(reverse.includes('lon=67.1'))

  assert.equal(mapsDirectionsUrl({ lat: 24.9, lng: 67.1 }), 'https://www.google.com/maps/dir/?api=1&destination=24.9%2C67.1')
  assert.equal(mapsDirectionsUrl('Amin Pharmacy'), 'https://www.google.com/maps/dir/?api=1&destination=Amin%20Pharmacy')
})

test('karachi bounds and nearest area', () => {
  assert.equal(withinKarachi(KARACHI_CENTER), true)
  assert.equal(withinKarachi({ lat: 40, lng: 67 }), false)
  assert.equal(nearestArea({ lat: 24.92, lng: 67.09 }), 'gulshan')
  assert.equal(nearestArea({ lat: 24.81, lng: 67.03 }), 'clifton')
})

test('osrm url uses lng,lat order and needs two points', () => {
  assert.equal(osrmUrl([]), null)
  assert.equal(osrmUrl([{ lat: 24.9, lng: 67.1 }]), null)
  const url = osrmUrl([{ lat: 24.9, lng: 67.1 }, { lat: 24.8, lng: 67.05 }])
  assert.ok(url.startsWith('https://router.project-osrm.org/route/v1/driving/67.1,24.9;67.05,24.8?'))
  assert.ok(url.includes('overview=full'))
  assert.ok(url.includes('geometries=geojson'))
})

test('osrm response is parsed and invalid responses fall back', () => {
  const parsed = parseOsrmRoute({
    routes: [{
      distance: 12345,
      duration: 900,
      geometry: { coordinates: [[67.1, 24.9], [67.05, 24.8]] },
    }],
  })
  assert.equal(parsed.source, 'osrm')
  assert.equal(parsed.distanceKm, 12.3)
  assert.equal(parsed.etaMin, 15)
  assert.deepEqual(parsed.path, [{ lat: 24.9, lng: 67.1 }, { lat: 24.8, lng: 67.05 }])

  assert.equal(parseOsrmRoute(null), null)
  assert.equal(parseOsrmRoute({ routes: [] }), null)
  assert.equal(parseOsrmRoute({ routes: [{ geometry: { coordinates: [[67.1, 24.9]] } }] }), null)
})

test('fallback route is the straight line with a haversine ETA', () => {
  const points = [{ lat: 24.9, lng: 67.1 }, { lat: 24.85, lng: 67.05 }]
  const route = fallbackRoute(points)
  assert.equal(route.source, 'fallback')
  assert.deepEqual(route.path, points)
  assert.equal(route.distanceKm, pathDistanceKm(points))
  assert.ok(route.etaMin >= 10)
  assert.equal(fallbackRoute([{ lat: 1, lng: 1 }]), null)
})
