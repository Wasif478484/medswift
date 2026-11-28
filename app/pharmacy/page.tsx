import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listOrdersForPharmacy } from '../../src/db/orders'
import { ORDER_STATES } from '../../src/data'

export default async function PharmacyPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'pharmacy') redirect('/sign-in')

  const orders = await listOrdersForPharmacy(await getDb(), session.user.pharmacyId ?? '')

  return (
    <main className="page page--portal">
      <section className="portal-top">
        <div className="wrap portal-top-inner">
          <div>
            <span className="eyebrow">Pharmacy portal</span>
            <h1 className="display">{session.user.email}</h1>
          </div>
        </div>
      </section>
      <div className="wrap portal-body">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Orders</h2>
              <p className="panel-sub">Shared order queue</p>
            </div>
          </div>
          {orders.length === 0 ? (
            <p className="panel-sub">No orders yet.</p>
          ) : (
            <ul className="orders-list">
              {orders.map((order) => (
                <li key={order!.id} className="portal-order">
                  <div>
                    <strong>{order!.orderNumber}</strong>
                    <span>{ORDER_STATES[order!.status]}</span>
                  </div>
                  <div className="portal-order-actions">
                    {order!.status < 2 && (
                      <form action={async () => { 'use server'; await (await import('./actions')).runPharmacyAction(order!.id, 'accept') }}>
                        <button type="submit" className="btn btn-primary btn-sm">Accept</button>
                      </form>
                    )}
                    {order!.status < 2 && (
                      <form action={async () => { 'use server'; await (await import('./actions')).runPharmacyAction(order!.id, 'reject') }}>
                        <button type="submit" className="btn btn-ghost btn-sm">Reject</button>
                      </form>
                    )}
                    {order!.status === 2 && (
                      <form action={async () => { 'use server'; await (await import('./actions')).runPharmacyAction(order!.id, 'ready') }}>
                        <button type="submit" className="btn btn-ink btn-sm">Mark ready</button>
                      </form>
                    )}
                    {order!.status === 3 && (
                      <form action={async () => { 'use server'; await (await import('./actions')).runPharmacyAction(order!.id, 'complete') }}>
                        <button type="submit" className="btn btn-primary btn-sm">Hand to rider</button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
