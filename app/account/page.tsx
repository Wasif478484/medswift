import Link from 'next/link'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listCustomerOrderIds } from '../../src/db/customers'
import { getOrder } from '../../src/db/orders'
import { listCustomerPrescriptions } from '../../src/db/prescriptions'
import { getOffers } from '../../src/db/queries'
import { ORDER_STATES, formatPKR } from '../../src/data'
import { StorefrontShell } from '../../src/components'
import RxConvert from './RxConvert'
import RxToCartButton from './RxToCartButton'
import ReorderButton, { QualityReportButton } from './ReorderButton'
import AddressBook from './AddressBook'

export const dynamic = 'force-dynamic'

export default async function AccountPage() {
  const session = await auth()
  if (!session?.user?.email) {
    return (
      <StorefrontShell>
        <section className="system-page account-page">
          <div className="wrap account-wrap account-wrap--empty">
            <span className="eyebrow">Account</span>
            <h1 className="display">Sign in to see your orders</h1>
            <p className="section-lead">Use Google or your email to get a magic link. No password needed.</p>
            <Link href="/sign-in" className="btn btn-primary">Sign in</Link>
          </div>
        </section>
      </StorefrontShell>
    )
  }

  const db = await getDb()
  const [ids, prescriptions, offerRows] = await Promise.all([
    listCustomerOrderIds(db, session.user.email),
    listCustomerPrescriptions(db, session.user.email),
    getOffers(db, { area: 'gulshan' }),
  ])
  const orders = await Promise.all(ids.map((id) => getOrder(db, id)))
  const offers = offerRows.filter((o) => o.qty > 0)

  return (
    <StorefrontShell>
      <section className="system-page account-page">
        <div className="wrap account-wrap">
          <span className="eyebrow">Account</span>
          <h1 className="display">Your orders</h1>
          <p className="section-lead">{session.user.email}</p>
          {orders.filter(Boolean).length === 0 ? (
            <p className="section-lead" style={{ marginTop: 24 }}>No orders yet. Browse live stock to place your first one.</p>
          ) : (
            <div className="orders-list" style={{ marginTop: 24 }}>
              {orders.filter(Boolean).map((order) => (
                <div key={order!.id} className="portal-order">
                  <Link href={`/track?id=${order!.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <div>
                      <strong className="order-number">{order!.orderNumber}</strong>
                      <span>{ORDER_STATES[order!.status]}{order!.rerouted ? ' · re-routed' : ''}</span>
                    </div>
                  </Link>
                  <div className="portal-order-actions">
                    <strong className="order-number tabular-nums">{formatPKR(order!.total)}</strong>
                    <Link href={`/track?id=${order!.id}`} className="text-link">Track</Link>
                    {order!.pharmacy ? (
                      <ReorderButton
                        lines={order!.lines.map((line) => ({ medicineId: line.medicine.id, qty: line.qty }))}
                        pharmacyId={order!.pharmacy.id}
                        pharmacyName={order!.pharmacy.name}
                      />
                    ) : null}
                  </div>
                  <ul className="portal-order-items">
                    {order!.lines.map((line, index) => (
                      <li key={`${line.medicine.id}-${index}`}>
                        <span>
                          <strong>{line.medicine.brand || line.medicine.name}</strong>
                          {line.medicine.manufacturer ? ` · ${line.medicine.manufacturer}` : ''}
                        </span>
                        <span>×{line.qty}</span>
                      </li>
                    ))}
                    <li>
                      <span>Batch number</span>
                      <span className="order-number tabular-nums">{order!.batchNumber ?? 'Not recorded'}</span>
                    </li>
                    <li>
                      <span>Packing photo</span>
                      <span>
                        {order!.packingPhotoUrl ? (
                          <a
                            className="text-link"
                            href={`/api/orders/${order!.id}/packing-photo`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View photo
                          </a>
                        ) : 'No packing photo recorded'}
                      </span>
                    </li>
                  </ul>
                  <QualityReportButton orderId={order!.id} />
                </div>
              ))}
            </div>
          )}
          <section style={{ marginTop: 32 }}>
            <h2>Prescriptions</h2>
            {prescriptions.length === 0 ? (
              <p className="section-lead">No prescriptions yet. <Link href="/rx" className="text-link">Upload a prescription</Link></p>
            ) : (
              <ul className="orders-list" style={{ marginTop: 16 }}>
                {prescriptions.map((p) => (
                  <li key={p.id} className="portal-order">
                    <div>
                      <strong>{p.fileName}</strong>
                      <span className="order-number tabular-nums">{p.status}</span>
                      <span>uploaded <span className="order-number tabular-nums">{new Date(p.uploadedAt).toLocaleString()}</span></span>
                      {p.notes ? <span>Notes: {p.notes}</span> : null}
                      {p.alternatives ? <span>Alternatives: {p.alternatives}</span> : null}
                      {p.orderId ? <span>Order <Link href={`/track?id=${p.orderId}`} className="text-link order-number">#{p.orderId}</Link></span> : null}
                    </div>
                    {p.status === 'approved' && !p.orderId && p.assignedPharmacyId && p.recommendedItems?.length ? (
                      <RxToCartButton
                        prescriptionId={p.id}
                        pharmacyId={p.assignedPharmacyId}
                        items={p.recommendedItems}
                        label={`Convert pharmacist selection to cart`}
                      />
                    ) : null}
                    {p.status === 'approved' && !p.orderId ? (
                      <RxConvert prescriptionId={p.id} offers={offers} />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section style={{ marginTop: 32 }}>
            <AddressBook />
          </section>
        </div>
      </section>
    </StorefrontShell>
  )
}
