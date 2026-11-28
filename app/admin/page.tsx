import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listAllVerifications, listFlags } from '../../src/db/admin'
import { approve, requestChangesAction, resolveFlagAction } from './actions'

export default async function AdminPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'admin') redirect('/sign-in')

  const verifications = await listAllVerifications(await getDb())
  const flags = await listFlags(await getDb(), false)

  return (
    <main className="page page--portal">
      <section className="portal-top">
        <div className="wrap portal-top-inner">
          <div>
            <span className="eyebrow">Admin portal</span>
            <h1 className="display">{session.user.email}</h1>
          </div>
        </div>
      </section>
      <div className="wrap portal-body">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Licence verifications</h2>
              <p className="panel-sub">{verifications.length} applications</p>
            </div>
          </div>
          {verifications.length === 0 ? (
            <p className="panel-sub">No applications.</p>
          ) : (
            <ul className="orders-list">
              {verifications.map((v) => (
                <li key={v.id} className="portal-order">
                  <div>
                    <strong>{v.pharmacy}</strong>
                    <span>{v.status} · {v.licence}</span>
                  </div>
                  <div className="portal-order-actions">
                    {v.status === 'pending' && (
                      <>
                        <form action={async () => { 'use server'; await approve(v.id) }}>
                          <button type="submit" className="btn btn-primary btn-sm">Approve</button>
                        </form>
                        <form action={async () => { 'use server'; await requestChangesAction(v.id) }}>
                          <button type="submit" className="btn btn-ghost btn-sm">Request changes</button>
                        </form>
                      </>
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
              <h2>Open flags</h2>
              <p className="panel-sub">{flags.length} flags</p>
            </div>
          </div>
          {flags.length === 0 ? (
            <p className="panel-sub">No open flags.</p>
          ) : (
            <ul className="orders-list">
              {flags.map((f) => (
                <li key={f.id} className="portal-order">
                  <div>
                    <strong>{f.title}</strong>
                    <span>{f.detail} · {f.age}</span>
                  </div>
                  <div className="portal-order-actions">
                    <form action={async () => { 'use server'; await resolveFlagAction(f.id) }}>
                      <button type="submit" className="btn btn-primary btn-sm">Resolve</button>
                    </form>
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
