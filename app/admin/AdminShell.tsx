'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Badge, PortalHeader } from '../../src/components'
import { AnalyticsCharts } from './AnalyticsCharts'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../src/components/ui/table'
import { formatPKR } from '../../src/data'
import { Icon } from '../../src/icons'
import type { IconName } from '../../src/icons'
import {
  addMedicineAction,
  addPromoAction,
  addStaffAction,
  approve,
  approveQualityClaimAction,
  approveRiderAction,
  assignPrescriptionAction,
  dispatchRiderAction,
  expirePromoAction,
  rejectRiderAction,
  removeStaffAction,
  requestChangesAction,
  resolveFlagAction,
  setStaffRoleAction,
  settlePharmacyPayoutAction,
  settleRiderPayoutAction,
  settleRiderCashAction,
  togglePromoAction,
  updateMedicineAction,
} from './actions'

type AdminTab =
  | 'overview'
  | 'verifications'
  | 'staff'
  | 'flags'
  | 'prescriptions'
  | 'quality'
  | 'catalogue'
  | 'promos'
  | 'dispatch'
  | 'payouts'
  | 'analytics'
  | 'audit'

const navItems: { id: AdminTab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'verifications', label: 'Verifications', icon: 'verified' },
  { id: 'staff', label: 'Staff & Roles', icon: 'user' },
  { id: 'flags', label: 'Flags', icon: 'alert' },
  { id: 'prescriptions', label: 'Prescriptions', icon: 'file' },
  { id: 'quality', label: 'Quality Reports', icon: 'shield' },
  { id: 'catalogue', label: 'Medicine Catalogue', icon: 'capsule' },
  { id: 'promos', label: 'Promo Codes', icon: 'card' },
  { id: 'dispatch', label: 'Live Dispatch', icon: 'bike' },
  { id: 'payouts', label: 'Payouts', icon: 'wallet' },
  { id: 'analytics', label: 'Analytics', icon: 'trend' },
  { id: 'audit', label: 'Audit Log', icon: 'clock' },
]

type Medicine = {
  id: string
  name: string
  brand: string
  salt: string
  strength: string
  form: string
  pack: string
  category: string
  rx: boolean
  tone: string
  manufacturer: string | null
  description: string | null
  storageInstructions: string | null
}
type Promo = {
  code: string
  discountType: string
  discountValue: number
  maxDiscount: number | null
  minOrder: number | null
  active: boolean
  expiresAt: string | null
}
type AuditEntry = {
  id: number
  actorEmail: string | null
  actorRole: string | null
  action: string
  entityType: string
  entityId: string | null
  createdAt: string
}

function promoValue(promo: Promo) {
  return promo.discountType === 'percent' ? `${promo.discountValue}%` : formatPKR(promo.discountValue)
}

function MedicineFields({ medicine }: { medicine?: Medicine }) {
  return (
    <div className="portal-order-actions" style={{ flexWrap: 'wrap' }}>
      <input name="name" required defaultValue={medicine?.name} placeholder="Name" aria-label="Medicine name" className="field-input" style={{ width: 150 }} />
      <input name="brand" required defaultValue={medicine?.brand} placeholder="Brand" aria-label="Brand" className="field-input" style={{ width: 130 }} />
      <input name="salt" required defaultValue={medicine?.salt} placeholder="Salt" aria-label="Salt" className="field-input" style={{ width: 130 }} />
      <input name="strength" required defaultValue={medicine?.strength} placeholder="Strength" aria-label="Strength" className="field-input" style={{ width: 100 }} />
      <input name="form" required defaultValue={medicine?.form} placeholder="Form" aria-label="Form" className="field-input" style={{ width: 100 }} />
      <input name="pack" required defaultValue={medicine?.pack} placeholder="Pack" aria-label="Pack" className="field-input" style={{ width: 110 }} />
      <input name="category" required defaultValue={medicine?.category} placeholder="Category" aria-label="Category" className="field-input" style={{ width: 140 }} />
      <select name="tone" defaultValue={medicine?.tone ?? 'blue'} aria-label="Tone" className="field-input" style={{ width: 110 }}>
        <option value="blue">blue</option>
        <option value="red">red</option>
        <option value="green">green</option>
        <option value="amber">amber</option>
      </select>
      <input name="manufacturer" defaultValue={medicine?.manufacturer ?? ''} placeholder="Manufacturer" aria-label="Manufacturer" className="field-input" style={{ width: 140 }} />
      <input name="description" defaultValue={medicine?.description ?? ''} placeholder="Description" aria-label="Description" className="field-input" style={{ width: 180 }} />
      <input name="storageInstructions" defaultValue={medicine?.storageInstructions ?? ''} placeholder="Storage instructions" aria-label="Storage instructions" className="field-input" style={{ width: 180 }} />
      <label className="panel-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <input name="rx" type="checkbox" value="on" defaultChecked={medicine?.rx} /> Rx
      </label>
    </div>
  )
}

export function AdminShell({
  userEmail,
  metrics,
  verifications,
  riderApplications,
  staff,
  flags,
  unassignedRx,
  qualityReports,
  medicines,
  promoCodes,
  readyOrders,
  onlineRiders,
  payouts,
  analytics,
  liveOrders,
  auditEntries,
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
  qualityReports: {
    id: number
    orderId: number | null
    pharmacyName: string | null
    reason: string
    notes: string | null
    photoUrl: string | null
    status: string
    createdAt: string
  }[]
  medicines: Medicine[]
  promoCodes: Promo[]
  readyOrders: {
    id: number
    orderNumber: string
    area: string
    pharmacyName: string | null
    total: number
    placedAt: string
  }[]
  onlineRiders: { id: string; name: string; email: string }[]
  payouts: {
    pharmacies: { id: string; name: string; amount: number }[]
    riders: { id: string; name: string; amount: number; cashInHand: number }[]
  }
  analytics: {
    gmv: number
    commission: number
    aov: number
    rejectionRate: number
    paidCount: number
    reroutedCount: number
    codPendingCount: number
    codPendingValue: number
    topMisses: { query: string; searches: number }[]
    dailyGmv: { day: string; gmv: number; orders: number }[]
    statusCounts: { status: number; count: number }[]
  }
  liveOrders: {
    id: number
    orderNumber: string
    status: number
    paymentStatus: string
    total: number
    pharmacyName: string
    placedAt: string
  }[]
  auditEntries: AuditEntry[]
}) {
  const router = useRouter()
  const [tab, setTab] = useState<AdminTab>('overview')
  const [pending, startTransition] = useTransition()
  const [notice, setNotice] = useState<string | null>(null)
  const [editingMedicineId, setEditingMedicineId] = useState<string | null>(null)
  const [auditSearch, setAuditSearch] = useState('')
  const [auditActor, setAuditActor] = useState('')
  const [auditAction, setAuditAction] = useState('')
  const [auditEntity, setAuditEntity] = useState('')
  const [auditPage, setAuditPage] = useState(1)
  const AUDIT_PAGE_SIZE = 10

  const filteredAudit = auditEntries.filter(
    (e) =>
      (!auditAction || e.action === auditAction) &&
      (!auditEntity || e.entityType === auditEntity) &&
      (!auditActor || (e.actorEmail ?? '').toLowerCase().includes(auditActor.trim().toLowerCase())) &&
      (!auditSearch ||
        `${e.actorEmail} ${e.action} ${e.entityType} ${e.entityId}`.toLowerCase().includes(auditSearch.toLowerCase())),
  )
  const auditPageCount = Math.max(1, Math.ceil(filteredAudit.length / AUDIT_PAGE_SIZE))
  const currentAuditPage = Math.min(auditPage, auditPageCount)
  const pagedAudit = filteredAudit.slice(
    (currentAuditPage - 1) * AUDIT_PAGE_SIZE,
    currentAuditPage * AUDIT_PAGE_SIZE,
  )

  const runAction = (fn: () => Promise<unknown>, msg?: string) => {
    startTransition(async () => {
      try {
        await fn()
        if (msg) setNotice(msg)
        router.refresh()
      } catch {
        setNotice('Action failed â€” check input and retry.')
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
                      : item.id === 'quality'
                        ? qualityReports.filter((r) => r.status === 'open').length
                        : item.id === 'dispatch'
                          ? readyOrders.length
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
                {tab === 'quality' && 'Quality Reports'}
                {tab === 'catalogue' && 'Medicine Catalogue'}
                {tab === 'promos' && 'Promo Codes'}
                {tab === 'dispatch' && 'Live Dispatch'}
                {tab === 'payouts' && 'Payouts'}
                {tab === 'analytics' && 'Analytics'}
                {tab === 'audit' && 'Audit Log'}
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
                                <span className="portal-order-time">{v.area} Â· {v.licence}</span>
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
                          <span className="portal-order-time">{a.applicantEmail} Â· {a.phone}</span>
                        </div>
                        <Badge tone="warn">pending</Badge>
                      </div>
                      <div className="portal-order-head" style={{ marginBottom: 0 }}>
                        <span className="panel-sub">
                          {a.vehicleType} Â· {a.vehicleNumber} Â· CNIC {a.cnicNumber}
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
                          <strong className="order-number">{rx.id.slice(0, 8)} Â· {rx.fileName}</strong>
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

          {tab === 'quality' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Customer quality reports</h2>
                  <p className="panel-sub tabular-nums">{qualityReports.length} reports</p>
                </div>
              </div>
              {qualityReports.length === 0 ? (
                <div className="panel-empty">
                  <span className="empty-icon"><Icon name="check" size={20} /></span>
                  <strong>No reports</strong>
                  <p>Quality claims will appear here.</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Pharmacy</th>
                        <th>Reason</th>
                        <th>Order</th>
                        <th>Photo</th>
                        <th>Status</th>
                        <th className="num">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {qualityReports.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <strong>{r.pharmacyName ?? 'Unknown'}</strong>
                            {r.notes && <><br /><span className="panel-sub">{r.notes}</span></>}
                          </td>
                          <td className="mono-cell">{r.reason}</td>
                          <td className="mono-cell tabular-nums">{r.orderId ?? 'â€”'}</td>
                          <td>
                            {r.photoUrl ? (
                              <a className="text-link" href={r.photoUrl} target="_blank" rel="noreferrer">View</a>
                            ) : 'â€”'}
                          </td>
                          <td>
                            <Badge tone={r.status === 'approved' ? 'ok' : r.status === 'open' ? 'warn' : 'neutral'}>
                              {r.status}
                            </Badge>
                          </td>
                          <td className="num">
                            {r.status === 'open' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={pending}
                                onClick={() => runAction(() => approveQualityClaimAction(r.id), `Claim approved â€” ${r.pharmacyName ?? 'pharmacy'} struck.`)}
                              >
                                Approve Claim &amp; Strike Pharmacy
                              </button>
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

          {tab === 'catalogue' && (
            <>
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Add medicine</h2>
                    <p className="panel-sub tabular-nums">{medicines.length} medicines in catalogue</p>
                  </div>
                </div>
                <form
                  action={async (formData) => {
                    await addMedicineAction(formData)
                    router.refresh()
                  }}
                  className="portal-order-actions"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
                >
                  <MedicineFields />
                  <div><button type="submit" className="btn btn-primary btn-sm">Add medicine</button></div>
                </form>
              </section>

              <section className="panel" style={{ marginTop: 16 }}>
                <div className="panel-head">
                  <div>
                    <h2>Catalogue</h2>
                    <p className="panel-sub">Edit a medicine in place.</p>
                  </div>
                </div>
                <ul className="orders-list">
                  {medicines.map((m) => (
                    <li key={m.id} className="portal-order">
                      <div className="portal-order-foot" style={{ borderTop: 0, paddingTop: 0 }}>
                        <div>
                          <strong>{m.name}</strong> {m.rx && <Badge tone="warn">Rx</Badge>}
                          <span>{m.brand} Â· {m.salt} {m.strength} Â· {m.form} Â· {m.pack} Â· {m.category}</span>
                          {(m.manufacturer || m.description || m.storageInstructions) && (
                            <span className="panel-sub">
                              {[m.manufacturer, m.description, m.storageInstructions].filter(Boolean).join(' Â· ')}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditingMedicineId(editingMedicineId === m.id ? null : m.id)}
                        >
                          {editingMedicineId === m.id ? 'Cancel' : 'Edit'}
                        </button>
                      </div>
                      {editingMedicineId === m.id && (
                        <form
                          action={async (formData) => {
                            await updateMedicineAction(m.id, formData)
                            setEditingMedicineId(null)
                            router.refresh()
                          }}
                          className="portal-order-actions"
                          style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
                        >
                          <MedicineFields medicine={m} />
                          <div><button type="submit" className="btn btn-primary btn-sm">Save medicine</button></div>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {tab === 'promos' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Promo codes</h2>
                  <p className="panel-sub tabular-nums">{promoCodes.length} codes</p>
                </div>
              </div>
              <form
                action={async (formData) => {
                  await addPromoAction(formData)
                  router.refresh()
                }}
                className="portal-order-actions"
                style={{ flexWrap: 'wrap', marginBottom: 18 }}
              >
                <input name="code" required placeholder="CODE" aria-label="Promo code" className="field-input" style={{ width: 120 }} />
                <select name="discountType" aria-label="Discount type" className="field-input" style={{ width: 120 }}>
                  <option value="percent">percent</option>
                  <option value="fixed">fixed</option>
                </select>
                <input name="discountValue" type="number" min="0" required placeholder="Value" aria-label="Discount value" className="field-input" style={{ width: 110 }} />
                <input name="maxDiscount" type="number" min="0" placeholder="Max discount" aria-label="Max discount" className="field-input" style={{ width: 130 }} />
                <input name="minOrder" type="number" min="0" placeholder="Min order" aria-label="Minimum order" className="field-input" style={{ width: 110 }} />
                <input name="expiresAt" type="date" aria-label="Expiry date" className="field-input" style={{ width: 150 }} />
                <button type="submit" className="btn btn-primary btn-sm">Add promo</button>
              </form>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Discount</th>
                      <th className="num">Max</th>
                      <th className="num">Min order</th>
                      <th>Expires</th>
                      <th>Status</th>
                      <th className="num">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {promoCodes.map((c) => (
                      <tr key={c.code}>
                        <td className="mono-cell"><strong>{c.code}</strong></td>
                        <td className="tabular-nums">{promoValue(c)}</td>
                        <td className="num tabular-nums">{c.maxDiscount == null ? 'â€”' : formatPKR(c.maxDiscount)}</td>
                        <td className="num tabular-nums">{c.minOrder == null ? 'â€”' : formatPKR(c.minOrder)}</td>
                        <td className="mono-cell tabular-nums">{c.expiresAt?.slice(0, 10) ?? 'â€”'}</td>
                        <td><Badge tone={c.active ? 'ok' : 'neutral'}>{c.active ? 'active' : 'inactive'}</Badge></td>
                        <td className="num">
                          <div className="portal-order-actions" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={pending}
                              onClick={() => runAction(() => togglePromoAction(c.code))}
                            >
                              {c.active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={pending}
                              onClick={() => runAction(() => expirePromoAction(c.code))}
                            >
                              Expire
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'dispatch' && (
            <>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Ready orders awaiting dispatch</h2>
                  <p className="panel-sub tabular-nums">{readyOrders.length} ready Â· {onlineRiders.length} riders online</p>
                </div>
              </div>
              {readyOrders.length === 0 ? (
                <div className="panel-empty">
                  <span className="empty-icon"><Icon name="check" size={20} /></span>
                  <strong>Dispatch queue clear</strong>
                  <p>No ready orders are waiting for a rider.</p>
                </div>
              ) : (
                <ul className="orders-list">
                  {readyOrders.map((o) => (
                    <li key={o.id} className="portal-order">
                      <div className="portal-order-foot" style={{ borderTop: 0, paddingTop: 0 }}>
                        <div>
                          <strong className="order-number">{o.orderNumber}</strong>
                          <span>{o.pharmacyName ?? o.area} Â· {o.area} Â· <span className="tabular-nums">{formatPKR(o.total)}</span></span>
                        </div>
                        <form
                          action={async (formData) => {
                            await dispatchRiderAction(o.id, String(formData.get('riderId')), String(formData.get('note') ?? ''))
                            router.refresh()
                          }}
                          className="portal-order-actions"
                        >
                          <select
                            name="riderId"
                            required
                            aria-label={`Rider for ${o.orderNumber}`}
                            className="field-input"
                            style={{ width: 150 }}
                          >
                            {onlineRiders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                          </select>
                          <input name="note" placeholder="Dispatch note" aria-label="Dispatch note" className="field-input" style={{ width: 160 }} />
                          <button type="submit" className="btn btn-primary btn-sm" disabled={onlineRiders.length === 0}>Assign rider</button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {onlineRiders.length === 0 && <p className="panel-sub">No riders are online right now.</p>}
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Live COD orders</h2>
                  <p className="panel-sub tabular-nums">{liveOrders.length} recent COD / paid orders</p>
                </div>
              </div>
              {liveOrders.length === 0 ? (
                <p className="panel-sub">No live COD orders.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Order</th><th>Pharmacy</th><th>Payment</th><th className="num">Total</th><th>Placed</th></tr>
                    </thead>
                    <tbody>
                      {liveOrders.map((o) => (
                        <tr key={o.id}>
                          <td><strong className="order-number">{o.orderNumber}</strong><br /><span className="mono-cell">status {o.status}</span></td>
                          <td>{o.pharmacyName}</td>
                          <td>{o.paymentStatus}</td>
                          <td className="num tabular-nums">{formatPKR(o.total)}</td>
                          <td className="tabular-nums">{new Date(o.placedAt).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            </>
          )}

          {tab === 'payouts' && (
            <>
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Pharmacy payouts</h2>
                    <p className="panel-sub">Unpaid net payable on collected orders.</p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Pharmacy</th><th className="num">Unpaid net</th><th className="num">Action</th></tr>
                    </thead>
                    <tbody>
                      {payouts.pharmacies.map((p) => (
                        <tr key={p.id}>
                          <td><strong>{p.name}</strong><br /><span className="mono-cell">{p.id}</span></td>
                          <td className="num tabular-nums">{formatPKR(p.amount)}</td>
                          <td className="num">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={pending || p.amount === 0}
                              onClick={() => runAction(() => settlePharmacyPayoutAction(p.id), `Settled ${p.name}.`)}
                            >
                              Mark Payout Settled
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="panel" style={{ marginTop: 16 }}>
                <div className="panel-head">
                  <div>
                    <h2>Rider payouts</h2>
                    <p className="panel-sub">Unpaid delivery earnings.</p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Rider</th><th className="num">Unpaid earnings</th><th className="num">Cash in hand</th><th className="num">Action</th></tr>
                    </thead>
                    <tbody>
                      {payouts.riders.length === 0 ? (
                        <tr><td colSpan={4} className="panel-sub">No unpaid rider earnings or cash.</td></tr>
                      ) : payouts.riders.map((r) => (
                        <tr key={r.id}>
                          <td><strong>{r.name}</strong><br /><span className="mono-cell">{r.id}</span></td>
                          <td className="num tabular-nums">{formatPKR(r.amount)}</td>
                          <td className="num tabular-nums">{formatPKR(r.cashInHand)}</td>
                          <td className="num">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={pending}
                              onClick={() => runAction(() => settleRiderPayoutAction(r.id), `Settled ${r.name}.`)}
                            >
                              Mark Payout Settled
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={pending || r.cashInHand === 0}
                              onClick={() => runAction(() => settleRiderCashAction(r.id), `Settled cash for ${r.name}.`)}
                            >
                              Mark Cash Settled
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'analytics' && (
            <>
              <div className="kpi-grid">
                <div className="kpi">
                  <span className="kpi-label">GMV</span>
                  <strong className="order-number tabular-nums">{formatPKR(analytics.gmv)}</strong>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Net commission</span>
                  <strong className="order-number tabular-nums">{formatPKR(analytics.commission)}</strong>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Average order value</span>
                  <strong className="order-number tabular-nums">{formatPKR(analytics.aov)}</strong>
                </div>
                <div className="kpi">
                  <span className="kpi-label">COD pending</span>
                  <strong className="order-number tabular-nums">{formatPKR(analytics.codPendingValue)}</strong>
                  <span className="kpi-label tabular-nums">{analytics.codPendingCount} orders</span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Pharmacy rejection rate</span>
                  <strong className="order-number tabular-nums">{analytics.rejectionRate}%</strong>
                </div>
              </div>
              <p className="panel-sub tabular-nums">
                Based on {analytics.paidCount} paid orders · {analytics.reroutedCount} re-routed.
              </p>
              <div style={{ marginTop: 16 }}>
                <AnalyticsCharts
                  dailyGmv={analytics.dailyGmv}
                  statusCounts={analytics.statusCounts}
                  topMisses={analytics.topMisses}
                />
              </div>
              <section className="panel" style={{ marginTop: 16 }}>
                <div className="panel-head">
                  <div>
                    <h2>Top lost-sales searches</h2>
                    <p className="panel-sub">Most frequent zero-result queries.</p>
                  </div>
                </div>
                {analytics.topMisses.length === 0 ? (
                  <div className="panel-empty">
                    <span className="empty-icon"><Icon name="check" size={20} /></span>
                    <strong>No missed searches</strong>
                    <p>Nothing to recover yet.</p>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <Table className="data-table">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Search query</TableHead>
                          <TableHead className="text-right">Misses</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analytics.topMisses.map((m) => (
                          <TableRow key={m.query}>
                            <TableCell><strong>{m.query}</strong></TableCell>
                            <TableCell className="text-right tabular-nums">{m.searches}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </section>
            </>
          )}

          {tab === 'audit' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Audit log</h2>
                  <p className="panel-sub tabular-nums">
                    {filteredAudit.length} of {auditEntries.length} entries
                  </p>
                </div>
              </div>
              <div className="portal-order-actions" style={{ flexWrap: 'wrap', marginBottom: 16 }}>
                <input
                  value={auditActor}
                  onChange={(e) => {
                    setAuditActor(e.target.value)
                    setAuditPage(1)
                  }}
                  placeholder="Actor email"
                  aria-label="Filter by actor email"
                  className="field-input"
                  style={{ width: 200 }}
                />
                <input
                  value={auditSearch}
                  onChange={(e) => {
                    setAuditSearch(e.target.value)
                    setAuditPage(1)
                  }}
                  placeholder="Search action or entity id"
                  aria-label="Search audit log"
                  className="field-input"
                  style={{ width: 220 }}
                />
                <select
                  value={auditAction}
                  onChange={(e) => {
                    setAuditAction(e.target.value)
                    setAuditPage(1)
                  }}
                  aria-label="Filter by action"
                  className="field-input"
                  style={{ width: 180 }}
                >
                  <option value="">All actions</option>
                  {Array.from(new Set(auditEntries.map((e) => e.action))).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <select
                  value={auditEntity}
                  onChange={(e) => {
                    setAuditEntity(e.target.value)
                    setAuditPage(1)
                  }}
                  aria-label="Filter by entity type"
                  className="field-input"
                  style={{ width: 160 }}
                >
                  <option value="">All entities</option>
                  {Array.from(new Set(auditEntries.map((e) => e.entityType))).map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Actor</th><th>Action</th><th>Entity</th><th>Date</th></tr>
                  </thead>
                  <tbody>
                    {pagedAudit.length === 0 ? (
                      <tr><td colSpan={4} className="panel-sub">No matching entries.</td></tr>
                    ) : pagedAudit.map((e) => (
                      <tr key={e.id}>
                        <td>
                          <strong>{e.actorEmail ?? 'system'}</strong>
                          <br /><span className="panel-sub">{e.actorRole ?? 'unknown'}</span>
                        </td>
                        <td className="mono-cell">{e.action}</td>
                        <td className="mono-cell">{e.entityType}{e.entityId ? ` · ${e.entityId}` : ''}</td>
                        <td className="mono-cell tabular-nums">{e.createdAt.slice(0, 19).replace('T', ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="portal-order-actions" style={{ marginTop: 16 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={currentAuditPage <= 1}
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span className="panel-sub tabular-nums">
                  Page {currentAuditPage} of {auditPageCount}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={currentAuditPage >= auditPageCount}
                  onClick={() => setAuditPage((p) => Math.min(auditPageCount, p + 1))}
                >
                  Next
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  )
}

