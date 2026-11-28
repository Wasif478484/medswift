import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listReadyOrders } from '../../src/db/orders'
import { RiderView } from './RiderView'

export default async function RiderPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'rider') redirect('/sign-in')

  const orders = await listReadyOrders(await getDb())

  return <RiderView initialOrders={orders as any} email={session.user.email ?? ''} />
}
