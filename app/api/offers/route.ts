import { NextResponse } from 'next/server'
import { AREAS, CATEGORIES } from '../../../src/data'
import type { SortMode } from '../../../src/data'
import { getDb } from '../../../src/db/client'
import { getOffers, OFFER_LIMIT_MAX, OFFER_OFFSET_MAX, OFFER_SORTS } from '../../../src/db/queries'
import { releaseExpiredReservations } from '../../../src/db/payments'

const parseCount = (raw: string | null) =>
  raw === null ? undefined : /^\d+$/.test(raw) ? Number(raw) : NaN

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const area = AREAS.find((item) => item.id === params.get('area'))?.id ?? 'gulshan'
  const category = CATEGORIES.find((item) => item.name === params.get('category'))?.name
  const pharmacyId = params.get('pharmacy')?.trim() || undefined
  const sort = (OFFER_SORTS.find((item) => item === params.get('sort')) ?? 'best') as SortMode
  const limit = parseCount(params.get('limit'))
  const offset = parseCount(params.get('offset'))

  if (
    (limit !== undefined && (limit < 1 || limit > OFFER_LIMIT_MAX)) ||
    (offset !== undefined && offset > OFFER_OFFSET_MAX)
  ) {
    return NextResponse.json({ error: 'Invalid pagination' }, { status: 400 })
  }

  const db = await getDb()
  await releaseExpiredReservations(db).catch(() => {})
  const offers = await getOffers(db, {
    query: params.get('q') ?? '',
    area,
    category,
    pharmacyId,
    sort,
    limit,
    offset,
  })
  return NextResponse.json(offers)
}
