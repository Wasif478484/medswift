import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listOrdersForPharmacy } from '../../src/db/orders'
import { listPrescriptions } from '../../src/db/prescriptions'
import { ORDER_STATES } from '../../src/data'
import { approvePrescription, rejectPrescription } from './actions'

export default async function PharmacyPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'pharmacy') redirect('/sign-in')

  const db = await getDb()
  const orders = await listOrdersForPharmacy(db, session.user.pharmacyId ?? '')
  const prescriptions = await listPrescriptions(db)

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
                    <strong className="order-number">{order!.orderNumber}</strong>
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

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Prescription review</h2>
              <p className="panel-sub">{prescriptions.length} files</p>
            </div>
          </div>
          {prescriptions.length === 0 ? (
            <p className="panel-sub">No prescriptions uploaded.</p>
          ) : (
            <ul className="orders-list">
              {prescriptions.map((p) => (
                <li key={p.id} className="portal-order">
                  <div>
                    <strong>{p.fileName}</strong>
                    <span>{p.status}</span>
                  </div>
                  <div className="portal-order-actions">
                    {p.status === 'pending' && (
                      <>
                        <form action={async () => { 'use server'; await approvePrescription(p.id) }}>
                          <button type="submit" className="btn btn-primary btn-sm">Approve</button>
                        </form>
                        <form action={async () => { 'use server'; await rejectPrescription(p.id) }}>
                          <button type="submit" className="btn btn-ghost btn-sm">Reject</button>
                        </form>
                      </>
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
