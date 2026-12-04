import { redirect } from 'next/navigation'
import Link from 'next/link'
import { eq } from 'drizzle-orm'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listOrdersForPharmacy } from '../../src/db/orders'
import { listPrescriptionsForPharmacy } from '../../src/db/prescriptions'
import { medicines, pharmacies, stockEntries } from '../../src/db/schema'
import { ORDER_STATES, formatPKR } from '../../src/data'
import {
  runPharmacyAction,
  updateStock,
  setStoreStatus,
} from './actions'
import { approvePrescription, rejectPrescription } from './rx-actions'

export const dynamic = 'force-dynamic'

export default async function PharmacyPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'pharmacy') redirect('/sign-in')
  const pharmacyId = session.user.pharmacyId ?? ''
  const db = await getDb()

  const [orders, prescriptions, stock, store] = await Promise.all([
    listOrdersForPharmacy(db, pharmacyId),
    listPrescriptionsForPharmacy(db, pharmacyId),
    db
      .select({
        medicineId: stockEntries.medicineId,
        name: medicines.name,
        qty: stockEntries.qty,
        price: stockEntries.price,
        expiry: stockEntries.expiry,
      })
      .from(stockEntries)
      .innerJoin(medicines, eq(stockEntries.medicineId, medicines.id))
      .where(eq(stockEntries.pharmacyId, pharmacyId)),
    db.select().from(pharmacies).where(eq(pharmacies.id, pharmacyId)),
  ])

  return (
    <main className="page page--portal">
      <section className="portal-top">
        <div className="wrap portal-top-inner">
          <div>
            <span className="eyebrow">Pharmacy portal</span>
            <h1 className="display">{store[0]?.name ?? session.user.email}</h1>
          </div>
          <form action={async () => { 'use server'; await setStoreStatus(!store[0]?.open) }}>
            <button type="submit" className={`btn btn-sm ${store[0]?.open ? 'btn-ink' : 'btn-primary'}`}>
              {store[0]?.open ? 'Store open' : 'Store closed'}
            </button>
          </form>
        </div>
      </section>
      <div className="wrap portal-body">
        <section className="panel">
          <div className="panel-head">
            <div><h2>Orders</h2><p className="panel-sub">{orders.length} orders · re-routed orders are marked</p></div>
          </div>
          {orders.length === 0 ? (
            <p className="panel-sub">No orders yet.</p>
          ) : (
            <ul className="orders-list">
              {orders.map((order) => (
                <li key={order!.id} className="portal-order">
                  <div>
                    <strong className="order-number">{order!.orderNumber}</strong>
                    <span className="order-number">{ORDER_STATES[order!.status]}{order!.rerouted ? ' · re-routed' : ''} · {formatPKR(order!.total)}</span>
                  </div>
                  <div className="portal-order-actions">
                    {order!.status < 2 && <>
                      <form action={async () => { 'use server'; await runPharmacyAction(order!.id, 'accept') }}><button type="submit" className="btn btn-primary btn-sm">Accept</button></form>
                      <form action={async () => { 'use server'; await runPharmacyAction(order!.id, 'reject') }}><button type="submit" className="btn btn-ghost btn-sm">Reject & re-route</button></form>
                    </>}
                    {order!.status === 2 && <form action={async () => { 'use server'; await runPharmacyAction(order!.id, 'ready') }}><button type="submit" className="btn btn-ink btn-sm">Mark ready</button></form>}
                    {order!.status === 3 && <form action={async () => { 'use server'; await runPharmacyAction(order!.id, 'complete') }}><button type="submit" className="btn btn-primary btn-sm">Hand to rider</button></form>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><h2>Shelf & inventory</h2><p className="panel-sub">{stock.length} medicines · low stock below 10</p></div>
          </div>
          <ul className="orders-list">
            {stock.map((row) => (
              <li key={row.medicineId} className="portal-order">
                <div>
                  <strong>{row.name}</strong>
                  <span className="order-number">{formatPKR(row.price)} · expires {row.expiry}{row.qty < 10 ? ' · low stock' : ''}</span>
                </div>
                <form action={async (formData) => {
                  'use server'
                  await updateStock(
                    String(formData.get('medicineId')),
                    Number(formData.get('qty')),
                    Number(formData.get('price')),
                  )
                }} className="portal-order-actions">
                  <input type="hidden" name="medicineId" value={row.medicineId} />
                  <input type="number" name="qty" min="0" defaultValue={row.qty} aria-label={`${row.name} stock`} className="field-input" />
                  <input type="number" name="price" min="0" defaultValue={row.price} aria-label={`${row.name} price`} className="field-input" />
                  <button type="submit" className="btn btn-ghost btn-sm">Save</button>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div><h2>Prescription review</h2><p className="panel-sub">{prescriptions.length} files</p></div>
          </div>
          {prescriptions.length === 0 ? (
            <p className="panel-sub">No prescriptions uploaded.</p>
          ) : (
            <ul className="orders-list">
              {prescriptions.map((p) => (
                <li key={p.id} className="portal-order">
                  <div>
                    <strong>{p.fileName}</strong>
                    <span className="panel-sub" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <span className="order-number">{p.status}</span>{' '}
                      · uploaded <span className="order-number">{new Date(p.uploadedAt).toLocaleString()}</span>{' '}
                      · {p.customerEmail ?? 'unknown customer'}
                      {p.orderId ? <> · <Link href={`/track?id=${p.orderId}`} className="text-link">order <span className="order-number">#{p.orderId}</span></Link></> : null}
                    </span>
                    {p.notes ? <span>Notes: {p.notes}</span> : null}
                    {p.alternatives ? <span>Alternatives: {p.alternatives}</span> : null}
                    {p.rejectionReason ? <span>Rejection: {p.rejectionReason}</span> : null}
                    <a href={`/api/prescriptions/${p.id}/file`} className="text-link" target="_blank" rel="noreferrer">View document</a>
                    {p.reviewedBy ? <span>Reviewed by {p.reviewedBy}{p.reviewedAt ? ` · ${new Date(p.reviewedAt).toLocaleString()}` : ''}</span> : null}
                  </div>
                  <div className="portal-order-actions">
                    {p.status === 'pending' && <>
                      <form action={async (formData) => {
                        'use server'
                        const notes = String(formData.get('notes') ?? '')
                        const alternatives = String(formData.get('alternatives') ?? '')
                        return approvePrescription(p.id, notes, alternatives)
                      }} style={{ display: 'grid', gap: 6 }}>
                        <label>
                          Notes
                          <textarea name="notes" rows={2} className="field-input" defaultValue={p.notes ?? ''} />
                        </label>
                        <label>
                          Alternatives
                          <textarea name="alternatives" rows={2} className="field-input" defaultValue={p.alternatives ?? ''} />
                        </label>
                        <button type="submit" className="btn btn-primary btn-sm">Approve</button>
                        <button type="submit" formAction={async (formData) => {
                          'use server'
                          return rejectPrescription(p.id, String(formData.get('notes') ?? ''))
                        }} className="btn btn-ghost btn-sm">Reject</button>
                      </form>
                    </>}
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


