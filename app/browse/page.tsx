import { AREAS, CATEGORIES, offersFor, sortOffers } from '../../src/data'
import type { AreaId, Category } from '../../src/data'
import { getDb } from '../../src/db/client'
import { getOffers } from '../../src/db/queries'
import { BrowseView } from './BrowseView'

export const dynamic = 'force-dynamic'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; area?: string; category?: string; pharmacy?: string }>
}) {
  const params = await searchParams
  const area: AreaId = AREAS.some((item) => item.id === params.area)
    ? (params.area as AreaId)
    : 'gulshan'
  const category: Category | null =
    CATEGORIES.find((item) => item.name === params.category)?.name ?? null
  const query = typeof params.q === 'string' ? params.q : ''
  const pharmacyFilter = typeof params.pharmacy === 'string' && params.pharmacy.trim() ? params.pharmacy.trim() : null

  const offers =
    process.env.DATABASE_URL || !process.env.VERCEL
      ? await getOffers(await getDb(), { query, area, category, pharmacyId: pharmacyFilter, sort: 'best' })
      : sortOffers(
          offersFor(query, area, category).filter((o) => !pharmacyFilter || o.pharmacy.id === pharmacyFilter),
          'best',
        )

  return (
    <BrowseView
      offers={offers}
      query={query}
      area={area}
      category={category}
      pharmacyFilter={pharmacyFilter}
    />
  )
}
