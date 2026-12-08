'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge, PortalHeader } from '../../src/components'
import { Icon } from '../../src/icons'
import type { IconName } from '../../src/icons'
import {
  addStaffAction,
  approve,
  approveRiderAction,
  assignPrescriptionAction,
  rejectRiderAction,
  removeStaffAction,
  requestChangesAction,
  resolveFlagAction,
  setStaffRoleAction,
} from './actions'

type AdminTab = 'overview' | 'verifications' | 'staff' | 'flags' | 'prescriptions'

const navItems: { id: AdminTab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'verifications', label: 'Verifications', icon: 'verified' },
  { id: 'staff', label: 'Staff & Roles', icon: 'user' },
  { id: 'flags', label: 'Flags', icon: 'alert' },
  { id: 'prescriptions', label: 'Prescriptions', icon: 'file' },
]

export function AdminShell({
  userEmail,
  metrics,
  verifications,
  riderApplications,
  staff,
  flags,
  unassignedRx,
}: {
  userEmail: string
  metrics: {
    activeOrders: number
    reRouted: number
    pendingRx: number
    activePharmacies: number
    staff: number
    openFlags: number
    pendingVerifications: number
    deliveredOrders: number
    unassignedRx: number
  }
  verifications: {
    id: string
    pharmacy: string
    owner: string
    area: string
    licence: string
    submitted: string
    status: string
    applicantEmail?: string | null
    address?: string | null
    phone?: string | null
    documentUrl?: string | null
  }[]
  riderApplications: {
    id: string
    applicantEmail: string
    name: string
    phone: string
    vehicleType: string
    vehicleNumber: string
    cnicNumber: string
  }[]
  staff: {
    email: string
    role: string
    pharmacyId: string | null
    riderId: string | null
  }[]
  flags: {
    id: string
    title: string
    detail: string
    age: string
  }[]
  unassignedRx: {
    id: string
    fileName: string
    status: string
  }[]
}) {
  const router = useRouter()
  const [tab, setTab] = useState<AdminTab>('overview')
  const [pending, startTransition] = useTransition()
  const [notice, setNotice] = useState<string | null>(null)

  const runAction = (fn: () => Promise<unknown>, msg?: string) => {
    startTransition(async () => {
      try {
        await fn()
        if (msg) setNotice(msg)
        router.refresh()
      } catch {
        setNotice('Action failed — check input and retry.')
      }
    })
  }

  const cards = [
    ['Active orders', metrics.activeOrders],
    ['Delivered orders', metrics.deliveredOrders],
    ['Re-routed', metrics.reRouted],
    ['Open pharmacies', metrics.activePharmacies],
    ['Pending Rx', metrics.pendingRx],
    ['Unassigned Rx', metrics.unassignedRx],
    ['Pending licences', metrics.pendingVerifications],
    ['Open flags', metrics.openFlags],
    ['Staff accounts', metrics.staff],
  ] as const

  return (
    <div className="portal">
      <PortalHeader
        role="Admin"
        userName={userEmail}
        initials="AD"
        notificationCount={metrics.pendingVerifications + metrics.openFlags + metrics.unassignedRx}
        onBell={() => setTab('verifications')}
      />

      <div className="wrap portal-body">
        <aside className="portal-side">
          <nav className="portal-nav" aria-label="Admin workspace">
            {navItems.map((item) => {
              const count =
                item.id === 'verifications'
                  ? metrics.pendingVerifications
                  : item.id === 'flags'
                    ? flags.length
                    : item.id === 'prescriptions'
                      ? unassignedRx.length
                      : 0
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={tab === item.id ? 'page' : undefined}
                  onClick={() => setTab(item.id)}
                >
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {count > 0 && <span className="nav-count tabular-nums">{count}</span>}
                </button>
              )
            })}
          </nav>
        </aside>

        <main className="portal-main">
          <div className="portal-page-head">
            <div>
              <span className="eyebrow">Admin console</span>
              <h1 className="display portal-h1">
                {tab === 'overview' && 'Network Operations'}
                {tab === 'verifications' && 'Licence Verification'}
                {tab === 'staff' && 'Staff & Roles'}
                {tab === 'flags' && 'Open Flags'}
                {tab === 'prescriptions' && 'Assign Prescriptions'}
              </h1>
            </div>
          </div>

          {notice && (
            <div className="portal-banner" role="status">
              <Icon name="check" size={16} />
              <div><strong>{notice}</strong></div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNotice(null)}>
                Dismiss
              </button>
            </div>
          )}

          {tab === 'overview' && (
            <>
              <div className="kpi-grid">
                {cards.map(([label, value]) => (
                  <div className="kpi" key={label}>
                    <span className="kpi-label">{label}</span>
                    <strong className="order-number tabular-nums">{value}</strong>
                  </div>
                ))}
              </div>

              <div className="admin-grid">
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Pending licence queue</h2>
                      <p className="panel-sub tabular-nums">{metrics.pendingVerifications} awaiting review</p>
                    </div>
                    <button type="button" className="text-link" onClick={() => setTab('verifications')}>
                      Review all
                      <Icon name="arrow-right" size={14} />
                    </button>
                  </div>
                  {verifications.filter((v) => v.status === 'pending').length === 0 ? (
                    <div className="panel-empty">
                      <span className="empty-icon"><Icon name="check" size={20} /></span>
                      <strong>Queue clear</strong>
                      <p>All licence applications reviewed.</p>
                    </div>
                  ) : (
                    <ul className="orders-list">
                      {verifications
                        .filter((v) => v.status === 'pending')
                        .slice(0, 4)
                        .map((v) => (
                          <li key={v.id} className="portal-order">
                            <div className="portal-order-head">
                              <div>
                                <strong>{v.pharmacy}</strong>
                                <span className="portal-order-time">{v.area} · {v.licence}</span>
                              </div>
                              <Badge tone="warn">{v.status}</Badge>
                            </div>
                            <div className="portal-order-actions">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={pending}
                                onClick={() => runAction(() => approve(v.id), `Approved ${v.pharmacy}.`)}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                disabled={pending}
                                onClick={() => runAction(() => requestChangesAction(v.id), `Requested changes for ${v.pharmacy}.`)}
                              >
                                Request changes
                              </button>
                            </div>
                          </li>
                        ))}
                    </ul>
                  )}
                </section>

                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Open compliance flags</h2>
                      <p className="panel-sub tabular-nums">{flags.length} active</p>
                    </div>
                    <button type="button" className="text-link" onClick={() => setTab('flags')}>
                      View flags
                      <Icon name="arrow-right" size={14} />
                    </button>
                  </div>
                  {flags.length === 0 ? (
                    <div className="panel-empty">
                      <span className="empty-icon"><Icon name="check" size={20} /></span>
                      <strong>No open flags</strong>
                      <p>Network compliance is clear.</p>
                    </div>
                  ) : (
                    <div className="flag-list">
                      {flags.slice(0, 4).map((f) => (
                        <div key={f.id} className="flag-card">
                          <span className="flag-icon"><Icon name="alert" size={16} /></span>
                          <div>
                            <strong>{f.title}</strong>
                            <span>{f.detail}</span>
                            <small>{f.age}</small>
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={pending}
                            onClick={() => runAction(() => resolveFlagAction(f.id), `Resolved "${f.title}".`)}
                          >
                            Resolve
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {tab === 'verifications' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Licence verification applications</h2>
                  <p className="panel-sub tabular-nums">{verifications.length} total applications</p>
                </div>
              </div>
              {verifications.length === 0 ? (
                <p className="panel-sub">No applications.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Pharmacy</th>
                        <th>Owner</th>
                        <th>Area</th>
                        <th>Licence</th>
                        <th>Status</th>
                        <th className="num">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {verifications.map((v) => (
                        <tr key={v.id}>
                          <td>
                            <strong>{v.pharmacy}</strong>
                            {v.applicantEmail && <><br /><span className="mono-cell">{v.applicantEmail}</span></>}
                          </td>
                          <td>
                            {v.owner}
                            {v.phone && <><br /><span className="mono-cell">{v.phone}</span></>}
                          </td>
                          <td>
                            {v.area}
                            {v.address && <><br /><span className="panel-sub">{v.address}</span></>}
                          </td>
                          <td className="mono-cell">
                            {v.licence}
                            {v.documentUrl && (
                              <><br /><a className="text-link" href={`/api/admin/verification-file?id=${v.id}`}>Document</a></>
                            )}
                          </td>
                          <td>
                            <Badge tone={v.status === 'approved' ? 'ok' : v.status === 'pending' ? 'warn' : 'neutral'}>
                              {v.status}
                            </Badge>
                          </td>
                          <td className="num">
                            {(v.status === 'pending' || v.status === 'changesRequested') && (
                              <div className="portal-order-actions" style={{ justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={pending}
                                  onClick={() => runAction(() => approve(v.id))}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  disabled={pending}
                                  onClick={() => runAction(() => requestChangesAction(v.id))}
                                >
                                  Request changes
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === 'verifications' && (
            <section className="panel" style={{ marginTop: 16 }}>
              <div className="panel-head">
                <div>
                  <h2>Rider applications</h2>
                  <p className="panel-sub tabular-nums">{riderApplications.length} pending</p>
                </div>
              </div>
              {riderApplications.length === 0 ? (
                <p className="panel-sub">No pending rider applications.</p>
              ) : (
                <ul className="orders-list">
                  {riderApplications.map((a) => (
                    <li key={a.id} className="portal-order">
                      <div className="portal-order-head">
                        <div>
                          <strong>{a.name}</strong>
                          <span className="portal-order-time">{a.applicantEmail} · {a.phone}</span>
                        </div>
                        <Badge tone="warn">pending</Badge>
                      </div>
                      <div className="portal-order-head" style={{ marginBottom: 0 }}>
                        <span className="panel-sub">
                          {a.vehicleType} · {a.vehicleNumber} · CNIC {a.cnicNumber}
                        </span>
                        <div className="portal-order-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={pending}
                            onClick={() => runAction(() => approveRiderAction(a.id), `Approved rider ${a.name}.`)}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={pending}
                            onClick={() => runAction(() => rejectRiderAction(a.id), `Rejected rider ${a.name}.`)}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === 'staff' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Staff &amp; role access</h2>
                  <p className="panel-sub tabular-nums">{staff.length} staff accounts</p>
                </div>
              </div>

              <form
                action={async (formData) => {
                  await addStaffAction(
                    String(formData.get('email')),
                    String(formData.get('role')),
                    String(formData.get('pharmacyId') ?? '') || undefined,
                    String(formData.get('riderId') ?? '') || undefined,
                  )
                  router.refresh()
                }}
                className="portal-order-actions"
                style={{ flexWrap: 'wrap', marginBottom: 18 }}
              >
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="Staff email"
                  aria-label="Staff email"
                  className="field-input"
                  style={{ width: 220 }}
                />
                <select name="role" aria-label="Role" className="field-input" style={{ width: 130 }}>
                  <option value="pharmacy">Pharmacy</option>
                  <option value="rider">Rider</option>
                  <option value="admin">Admin</option>
                </select>
                <input
                  name="pharmacyId"
                  placeholder="Pharmacy ID"
                  aria-label="Pharmacy ID"
                  className="field-input"
                  style={{ width: 130 }}
                />
                <input
                  name="riderId"
                  placeholder="Rider ID"
                  aria-label="Rider ID"
                  className="field-input"
                  style={{ width: 130 }}
                />
                <button type="submit" className="btn btn-primary btn-sm">Add staff</button>
              </form>

              <ul className="orders-list">
                {staff.map((s) => (
                  <li key={s.email} className="portal-order">
                    <div className="portal-order-foot" style={{ borderTop: 0, paddingTop: 0 }}>
                      <div>
                        <strong>{s.email}</strong>
                        <span>{s.pharmacyId ?? s.riderId ?? 'Network scope'}</span>
                      </div>
                      <div className="portal-order-actions">
                        <form
                          action={async (formData) => {
                            await setStaffRoleAction(s.email, String(formData.get('role')))
                            router.refresh()
                          }}
                          className="portal-order-actions"
                        >
                          <select
                            name="role"
                            defaultValue={s.role}
                            aria-label={`Role for ${s.email}`}
                            className="field-input"
                            style={{ width: 120 }}
                          >
                            <option value="pharmacy">Pharmacy</option>
                            <option value="rider">Rider</option>
                            <option value="admin">Admin</option>
                          </select>
                          <button type="submit" className="btn btn-ghost btn-sm">Save</button>
                        </form>
                        {s.email !== 'admin@medswift.local' && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={pending}
                            onClick={() => runAction(() => removeStaffAction(s.email))}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tab === 'flags' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Open flags</h2>
                  <p className="panel-sub tabular-nums">{flags.length} active signals</p>
                </div>
              </div>
              {flags.length === 0 ? (
                <div className="panel-empty">
                  <span className="empty-icon"><Icon name="check" size={20} /></span>
                  <strong>No open flags</strong>
                  <p>Everything looks clean.</p>
                </div>
              ) : (
                <div className="flag-list">
                  {flags.map((f) => (
                    <div key={f.id} className="flag-card">
                      <span className="flag-icon"><Icon name="alert" size={16} /></span>
                      <div>
                        <strong>{f.title}</strong>
                        <span>{f.detail}</span>
                        <small>{f.age}</small>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={pending}
                        onClick={() => runAction(() => resolveFlagAction(f.id))}
                      >
                        Resolve
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'prescriptions' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Assign prescriptions to pharmacies</h2>
                  <p className="panel-sub tabular-nums">{unassignedRx.length} unassigned</p>
                </div>
              </div>
              {unassignedRx.length === 0 ? (
                <div className="panel-empty">
                  <span className="empty-icon"><Icon name="check" size={20} /></span>
                  <strong>All prescriptions assigned</strong>
                  <p>Every uploaded prescription has an assigned pharmacy.</p>
                </div>
              ) : (
                <ul className="orders-list">
                  {unassignedRx.map((rx) => (
                    <li key={rx.id} className="portal-order">
                      <div className="portal-order-foot" style={{ borderTop: 0, paddingTop: 0 }}>
                        <div>
                          <strong className="order-number">{rx.id.slice(0, 8)} · {rx.fileName}</strong>
                          <span>Status: {rx.status}</span>
                        </div>
                        <form
                          action={async (formData) => {
                            await assignPrescriptionAction(rx.id, String(formData.get('pharmacyId')))
                            router.refresh()
                          }}
                          className="portal-order-actions"
                        >
                          <input
                            name="pharmacyId"
                            placeholder="Pharmacy ID (e.g. amin)"
                            aria-label={`Assign ${rx.id}`}
                            className="field-input"
                            style={{ width: 180 }}
                            required
                          />
                          <button type="submit" className="btn btn-primary btn-sm">Assign</button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  )
}
