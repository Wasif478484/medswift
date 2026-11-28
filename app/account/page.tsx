import Link from 'next/link'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listCustomerOrderIds } from '../../src/db/customers'
import { getOrder } from '../../src/db/orders'
import { ORDER_STATES, formatPKR } from '../../src/data'

export const dynamic = 'force-dynamic'

export default async function AccountPage() {
  const session = await auth()
  if (!session?.user?.email) {
    return (
      <main className="page">
        <section className="system-page">
          <div className="wrap">
            <span className="eyebrow">Account</span>
            <h1 className="display">Sign in to see your orders</h1>
            <p className="section-lead">Use your email to get a magic link. No password needed.</p>
            <Link href="/sign-in" className="btn btn-primary" style={{ marginTop: 20, display: 'inline-flex' }}>Sign in</Link>
          </div>
        </section>
      </main>
    )
  }

  const db = await getDb()
  const ids = await listCustomerOrderIds(db, session.user.email)
  const orders = await Promise.all(ids.map((id) => getOrder(db, id)))

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Account</span>
          <h1 className="display">Your orders</h1>
          <p className="section-lead">{session.user.email}</p>
          {orders.filter(Boolean).length === 0 ? (
            <p className="section-lead" style={{ marginTop: 24 }}>No orders yet. Browse live stock to place your first one.</p>
          ) : (
            <div className="orders-list" style={{ marginTop: 24 }}>
              {orders.filter(Boolean).map((order) => (
                <Link href={`/track?id=${order!.id}`} key={order!.id} className="portal-order" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div>
                    <strong className="order-number">{order!.orderNumber}</strong>
                    <span>{ORDER_STATES[order!.status]}{order!.rerouted ? ' · re-routed' : ''}</span>
                  </div>
                  <div className="portal-order-actions">
                    <strong className="order-number">{formatPKR(order!.total)}</strong>
                    <span className="text-link">Track</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
