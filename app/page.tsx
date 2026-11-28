import { getDb } from '../src/db/client'
import { getOffers } from '../src/db/queries'
import { HomeClient } from './HomeClient'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const offers = await getOffers(await getDb(), {
    query: 'Panadol 500 mg',
    area: 'gulshan',
    sort: 'nearest',
  })
  return <HomeClient offers={offers} />
}
