import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import { getOffers } from '../../../src/db/queries'
import type { AreaId, Category, SortMode } from '../../../src/data'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const area = (params.get('area') ?? 'gulshan') as AreaId
  const query = params.get('q') ?? ''
  const category = params.get('category') as Category | null
  const sort = (params.get('sort') ?? 'best') as SortMode

  const offers = await getOffers(await getDb(), { query, area, category, sort })
  return NextResponse.json(offers)
}
