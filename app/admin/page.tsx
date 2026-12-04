import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import {
  listAllVerifications,
  listFlags,
  listStaff,
} from '../../src/db/admin'
import { getAdminMetrics } from '../../src/db/metrics'
import { listPrescriptions } from '../../src/db/prescriptions'
import {
  addStaffAction,
  approve,
  assignPrescriptionAction,
  removeStaffAction,
  requestChangesAction,
  resolveFlagAction,
  setStaffRoleAction,
} from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'admin') redirect('/sign-in')
  const db = await getDb()
  const unassignedRx = await listPrescriptions(db).then((rows) => rows.filter((r) => r.assignedPharmacyId === null))
  const [verifications, flags, staff, metrics] = await Promise.all([
    listAllVerifications(db),
    listFlags(db, false),
    listStaff(db),
    getAdminMetrics(db),
  ])

  const cards = [
    ['Active orders', metrics.activeOrders],
    ['Re-routed', metrics.reRouted],
    ['Pending Rx', metrics.pendingRx],
    ['Open pharmacies', metrics.activePharmacies],
    ['Staff', metrics.staff],
    ['Open flags', metrics.openFlags],
    ['Pending verifications', metrics.pendingVerifications],
    ['Delivered orders', metrics.deliveredOrders],
    ['Unassigned Rx', metrics.unassignedRx],
  ] as const

  return (
    <main className="page page--portal">
      <section className="portal-top">
        <div className="wrap portal-top-inner">
          <div>
            <span className="eyebrow">Admin console</span>
            <h1 className="display">Network operations</h1>
          </div>
        </div>
      </section>
      <div className="wrap portal-body">
        <section className="panel">
          <div className="panel-head"><div><h2>Overview</h2><p className="panel-sub">Live network state</p></div></div>
          <div className="kpi-grid">
            {cards.map(([label, value]) => (
              <div className="kpi" key={label}>
                <span className="kpi-label">{label}</span>
                <strong className="order-number">{value}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head"><div><h2>Licence verification</h2><p className="panel-sub">{verifications.length} applications</p></div></div>
          {verifications.length === 0 ? <p className="panel-sub">No applications.</p> : (
            <ul className="orders-list">
              {verifications.map((v) => (
                <li key={v.id} className="portal-order">
                  <div><strong>{v.pharmacy}</strong><span>{v.status} · {v.licence}</span></div>
                  <div className="portal-order-actions">
                    {v.status === 'pending' && <>
                      <form action={async () => { 'use server'; await approve(v.id) }}><button className="btn btn-primary btn-sm" type="submit">Approve</button></form>
                      <form action={async () => { 'use server'; await requestChangesAction(v.id) }}><button className="btn btn-ghost btn-sm" type="submit">Request changes</button></form>
                    </>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><div><h2>Staff & roles</h2><p className="panel-sub">{staff.length} accounts</p></div></div>
          <form action={async (formData) => {
            'use server'
            await addStaffAction(
              String(formData.get('email')),
              String(formData.get('role')),
              String(formData.get('pharmacyId') ?? '') || undefined,
              String(formData.get('riderId') ?? '') || undefined,
            )
          }} className="portal-order-actions" style={{ marginBottom: 16 }}>
            <input name="email" type="email" required placeholder="email" aria-label="Staff email" className="field-input" style={{ width: 200 }} />
            <select name="role" aria-label="Role" className="field-input">
              <option value="pharmacy">Pharmacy</option>
              <option value="rider">Rider</option>
              <option value="admin">Admin</option>
            </select>
            <input name="pharmacyId" placeholder="Pharmacy ID" aria-label="Pharmacy ID" className="field-input" style={{ width: 120 }} />
            <input name="riderId" placeholder="Rider ID" aria-label="Rider ID" className="field-input" style={{ width: 120 }} />
            <button type="submit" className="btn btn-primary btn-sm">Add staff</button>
          </form>
          <ul className="orders-list">
            {staff.map((s) => (
              <li key={s.email} className="portal-order">
                <div><strong>{s.email}</strong><span>{s.pharmacyId ?? s.riderId ?? '—'}</span></div>
                <div className="portal-order-actions">
                  <form action={async (formData) => { 'use server'; await setStaffRoleAction(String(formData.get('email')), String(formData.get('role'))) }} className="portal-order-actions">
                    <input type="hidden" name="email" value={s.email} />
                    <select name="role" defaultValue={s.role} aria-label={`Role for ${s.email}`} className="field-input">
                      <option value="pharmacy">Pharmacy</option>
                      <option value="rider">Rider</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button type="submit" className="btn btn-ghost btn-sm">Save</button>
                  </form>
                  {s.email !== 'admin@medswift.local' && (
                    <form action={async () => { 'use server'; await removeStaffAction(s.email) }}>
                      <button type="submit" className="btn btn-ghost btn-sm">Remove</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head"><div><h2>Open flags</h2><p className="panel-sub">{flags.length} flags</p></div></div>
          {flags.length === 0 ? <p className="panel-sub">No open flags.</p> : (
            <ul className="orders-list">
              {flags.map((f) => (
                <li key={f.id} className="portal-order">
                  <div><strong>{f.title}</strong><span>{f.detail} · {f.age}</span></div>
                  <form action={async () => { 'use server'; await resolveFlagAction(f.id) }}>
                    <button type="submit" className="btn btn-primary btn-sm">Resolve</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        
        <section className="panel">
          <div className="panel-head"><div><h2>Assign prescriptions</h2><p className="panel-sub">{unassignedRx.length} unassigned</p></div></div>
          {unassignedRx.length === 0 ? <p className="panel-sub">No unassigned prescriptions.</p> : (
            <ul className="orders-list">
              {unassignedRx.map((rx) => (
                <li key={rx.id} className="portal-order">
                  <div><strong className="order-number">{rx.id.slice(0, 8)}</strong><span>{rx.status}</span></div>
                  <form action={async (formData) => { 'use server'; await assignPrescriptionAction(rx.id, String(formData.get('pharmacyId'))) }} className="portal-order-actions">
                    <input name="pharmacyId" placeholder="Pharmacy ID" aria-label={`Assign ${rx.id}`} className="field-input" style={{ width: 140 }} />
                    <button type="submit" className="btn btn-primary btn-sm">Assign</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

</section>
      </div>
    </main>
  )
}




