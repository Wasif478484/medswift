import { offersFor, sortOffers } from '../src/data'
import { getDb } from '../src/db/client'
import { getOffers } from '../src/db/queries'
import { HomeClient } from './HomeClient'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const offers =
    process.env.DATABASE_URL || !process.env.VERCEL
      ? await getOffers(await getDb(), {
          area: 'gulshan',
          sort: 'best',
          limit: 100,
        })
      : sortOffers(offersFor('', 'gulshan'), 'best')

  return <HomeClient offers={offers} />
}
