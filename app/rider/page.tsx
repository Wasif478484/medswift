import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listReadyOrders } from '../../src/db/orders'
import { getRider } from '../../src/db/riders'
import { RiderView } from './RiderView'

export default async function RiderPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'rider') redirect('/sign-in')

  const db = await getDb()
  const orders = await listReadyOrders(db)
  const rider = session.user.riderId ? await getRider(db, session.user.riderId) : null

  return (
    <RiderView
      initialOrders={orders as any}
      email={session.user.email ?? ''}
      initialOnline={rider?.online ?? false}
      initialCashInHand={rider?.cashInHand ?? 0}
    />
  )
}
