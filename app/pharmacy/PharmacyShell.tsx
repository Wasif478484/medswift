'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ORDER_STATES, formatPKR, stockStatus } from '../../src/data'
import { Badge, PortalHeader } from '../../src/components'
import { Icon } from '../../src/icons'
import type { IconName } from '../../src/icons'
import { runPharmacyAction, setStoreStatus, updatePharmacyProfile, updateStock } from './actions'
import { approvePrescription, rejectPrescription } from './rx-actions'
import { approvePrescriptionWithCart } from './rx-cart-actions'

type PharmacyTab = 'overview' | 'orders' | 'inventory' | 'prescriptions'
type OrderFilter = 'all' | 'incoming' | 'preparing' | 'ready' | 'completed'

export interface PharmacyOrderRow {
  id: number
  orderNumber: string
  status: number
  rerouted: boolean
  total: number
  area: string
  placedAt: string
  lines: { name: string; qty: number }[]
}

export interface PharmacyStockRow {
  medicineId: string
  name: string
  qty: number
  price: number
  expiry: string
  expiryDate: string | null
}

interface ImportPreviewRow {
  line: number
  medicineId: string
  qty: number
  price: number
  expiryDate: string | null
  valid: boolean
  error: string
}

interface ImportPreview {
  rows: ImportPreviewRow[]
  validCount: number
  errorCount: number
}

export interface PharmacyRxRow {
  id: string
  fileName: string
  status: string
  uploadedAt: string
  customerEmail: string | null
  orderId: number | null
  notes: string | null
  alternatives: string | null
  rejectionReason: string | null
  reviewedBy: string | null
  reviewedAt: string | null
}

const navItems: { id: PharmacyTab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'orders', label: 'Orders', icon: 'package' },
  { id: 'inventory', label: 'Inventory', icon: 'store' },
  { id: 'prescriptions', label: 'Prescriptions', icon: 'file' },
]

function orderStage(status: number): Exclude<OrderFilter, 'all'> {
  if (status < 2) return 'incoming'
  if (status === 2) return 'preparing'
  if (status === 3) return 'ready'
  return 'completed'
}

function expiryFlag(row: PharmacyStockRow) {
  if (!row.expiryDate) return null
  const days = Math.ceil((new Date(row.expiryDate).getTime() - Date.now()) / 86_400_000)
  if (days < 0) return { label: 'Expired — remove from sale', tone: 'danger' as const }
  if (days < 30) return { label: `Near expiry · ${days} days`, tone: 'warn' as const }
  return null
}

function RejectOrderForm({
  orderId,
  pending,
  onReject,
}: {
  orderId: number
  pending: boolean
  onReject: (orderId: number, reason: string) => void
}) {
  return (
    <form
      action={(formData) => onReject(orderId, String(formData.get('reason') ?? ''))}
      className="portal-order-actions"
    >
      <label className="sr-only" htmlFor={`reject-reason-${orderId}`}>
        Rejection reason for order {orderId}
      </label>
      <select
        id={`reject-reason-${orderId}`}
        name="reason"
        className="field-input"
        defaultValue="Out of stock"
        disabled={pending}
      >
        <option>Out of stock</option>
        <option>Cannot source</option>
        <option>Prescription issue</option>
        <option>Other</option>
      </select>
      <button type="submit" className="btn btn-ghost btn-sm" disabled={pending}>
        Reject &amp; re-route
      </button>
    </form>
  )
}

function ReadyOrderForm({
  orderId,
  pending,
  onReady,
}: {
  orderId: number
  pending: boolean
  onReady: (orderId: number, batchNumber: string, packingPhotoUrl: string) => void
}) {
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      action={async (formData) => {
        setError(null)
        const batchNumber = String(formData.get('batchNumber') ?? '').trim()
        const file = formData.get('photo')
        if (!batchNumber || !(file instanceof File) || file.size === 0) {
          setError('Enter a batch number and choose a packing photo.')
          return
        }
        const payload = new FormData()
        payload.set('photo', file)
        try {
          const response = await fetch(`/api/orders/${orderId}/packing-photo`, {
            method: 'POST',
            body: payload,
          })
          if (!response.ok) {
            setError('Packing photo upload failed — JPG, PNG, WebP or PDF under 10 MB.')
            return
          }
          const upload = (await response.json()) as { url?: string }
          if (!upload.url) {
            setError('Packing photo upload failed.')
            return
          }
          onReady(orderId, batchNumber, upload.url)
        } catch {
          setError('Packing photo upload failed — please retry.')
        }
      }}
      style={{ display: 'grid', gap: 6 }}
    >
      <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
        Batch number
        <input
          name="batchNumber"
          className="field-input"
          maxLength={80}
          required
          disabled={pending}
          placeholder="e.g. BATCH-42"
        />
      </label>
      <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
        Packing photo · JPG, PNG, WebP or PDF · max 10 MB
        <input
          name="photo"
          type="file"
          className="field-input"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
          disabled={pending}
        />
      </label>
      {error && (
        <span className="panel-sub" role="alert">
          {error}
        </span>
      )}
      <button type="submit" className="btn btn-ink btn-sm" disabled={pending}>
        Mark ready
      </button>
    </form>
  )
}

function StockImportPanel({ onImported }: { onImported: () => void }) {
  const [csv, setCsv] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (dryRun: boolean) => {
    setBusy(true)
    setError(null)
    setPreview(null)
    try {
      const response = await fetch('/api/pharmacy/stock/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv, dryRun }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(String(data.error ?? 'Import failed'))
        if (data.rows) setPreview(data)
      } else if (dryRun) setPreview(data)
      else {
        setCsv('')
        onImported()
      }
    } catch {
      setError('Import failed — please retry.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Bulk stock import</h2>
          <span className="panel-sub">medicineId,qty,price,expiryDate · max 500 rows</span>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
          CSV file
          <input
            type="file"
            accept=".csv,text/csv"
            className="field-input"
            disabled={busy}
            onChange={async (event) => {
              const file = event.target.files?.[0]
              if (file) setCsv(await file.text())
            }}
          />
        </label>
        <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
          CSV text
          <textarea
            className="field-input"
            rows={4}
            value={csv}
            disabled={busy}
            onChange={(event) => setCsv(event.target.value)}
            placeholder="medicineId,qty,price,expiryDate"
          />
        </label>
        <div className="portal-order-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy || !csv.trim()}
            onClick={() => submit(true)}
          >
            Preview
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy || !preview || preview.validCount === 0 || preview.errorCount > 0}
            onClick={() => submit(false)}
          >
            Confirm import
          </button>
        </div>
        {error && (
          <span className="panel-sub" role="alert">
            {error}
          </span>
        )}
        {preview && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="num">Line</th>
                  <th>Medicine</th>
                  <th className="num">Qty</th>
                  <th className="num">Price</th>
                  <th>Expiry</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.line}>
                    <td className="num tabular-nums">{row.line}</td>
                    <td>{row.medicineId}</td>
                    <td className="num tabular-nums">{row.qty}</td>
                    <td className="num tabular-nums">{formatPKR(row.price)}</td>
                    <td className="tabular-nums">{row.expiryDate ?? '—'}</td>
                    <td>
                      <Badge tone={row.valid ? 'ok' : 'danger'}>
                        {row.valid ? 'Ready' : row.error}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

function RxApproveForm({ rx, stock }: { rx: PharmacyRxRow; stock: PharmacyStockRow[] }) {
  const router = useRouter()
  const available = useMemo(() => stock.filter((row) => row.qty > 0), [stock])
  const [selected, setSelected] = useState<Record<string, number>>({})
  const total = available.reduce((sum, row) => {
    const qty = selected[row.medicineId]
    return qty ? sum + row.price * Math.min(qty, row.qty) : sum
  }, 0)

  const setQty = (row: PharmacyStockRow, raw: number) => {
    setSelected((prev) => ({
      ...prev,
      [row.medicineId]: Math.max(1, Math.min(Math.floor(raw) || 1, row.qty)),
    }))
  }

  return (
    <form
      action={async (formData) => {
        const notes = String(formData.get('notes') ?? '')
        const alternatives = String(formData.get('alternatives') ?? '')
        const items = Object.entries(selected).map(([medicineId, qty]) => ({ medicineId, qty }))
        if (items.length) await approvePrescriptionWithCart(rx.id, notes, alternatives, items)
        else await approvePrescription(rx.id, notes, alternatives)
        router.refresh()
      }}
      style={{ display: 'grid', gap: 8 }}
    >
      <label style={{ display: 'grid', gap: 4, fontSize: '0.7813rem' }}>
        Pharmacist notes
        <textarea
          name="notes"
          rows={2}
          className="field-input"
          style={{ width: '100%', padding: 8 }}
          defaultValue={rx.notes ?? ''}
        />
      </label>
      <label style={{ display: 'grid', gap: 4, fontSize: '0.7813rem' }}>
        Alternatives (optional)
        <textarea
          name="alternatives"
          rows={2}
          className="field-input"
          style={{ width: '100%', padding: 8 }}
          defaultValue={rx.alternatives ?? ''}
        />
      </label>
      <div style={{ display: 'grid', gap: 6, fontSize: '0.7813rem' }}>
        <span>Recommend in-stock medicines</span>
        {available.length === 0 ? (
          <span className="panel-sub">No in-stock medicines at this pharmacy.</span>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
            {available.map((row) => (
              <li key={row.medicineId} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={selected[row.medicineId] !== undefined}
                    onChange={(event) =>
                      setSelected((prev) => {
                        const next = { ...prev }
                        if (event.target.checked) next[row.medicineId] = 1
                        else delete next[row.medicineId]
                        return next
                      })
                    }
                  />
                  <span>{row.name}</span>
                  <span className="panel-sub tabular-nums">
                    {formatPKR(row.price)} · {row.qty} in stock
                  </span>
                </label>
                {selected[row.medicineId] !== undefined && (
                  <input
                    type="number"
                    min={1}
                    max={row.qty}
                    value={selected[row.medicineId]}
                    onChange={(event) => setQty(row, Number(event.target.value))}
                    aria-label={`${row.name} quantity`}
                    className="field-input tabular-nums"
                    style={{ width: 72 }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        <strong className="tabular-nums">Selected total: {formatPKR(total)}</strong>
      </div>
      <div className="portal-order-actions">
        <button type="submit" className="btn btn-primary btn-sm">
          Approve
        </button>
        <button
          type="submit"
          formAction={async (formData) => {
            await rejectPrescription(rx.id, String(formData.get('notes') ?? ''))
            router.refresh()
          }}
          className="btn btn-ghost btn-sm"
        >
          Reject
        </button>
      </div>
    </form>
  )
}

export function PharmacyShell({
  storeName,
  monogram,
  hours,
  initialOpen,
  profile,
  orders,
  stock,
  prescriptions,
}: {
  storeName: string
  monogram: string
  hours: string
  initialOpen: boolean
  profile: {
    name: string
    address: string
    phone: string
    licenseNumber: string
    licenseExpiry: string
    hours: string
    open: boolean
  }
  orders: PharmacyOrderRow[]
  stock: PharmacyStockRow[]
  prescriptions: PharmacyRxRow[]
}) {
  const router = useRouter()
  const [tab, setTab] = useState<PharmacyTab>('overview')
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all')
  const [stockQuery, setStockQuery] = useState('')
  const [pending, startTransition] = useTransition()
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const incomingCount = orders.filter((o) => o.status < 2).length
  const activeCount = orders.filter((o) => o.status === 2 || o.status === 3).length
  const lowStock = useMemo(() => stock.filter((s) => s.qty < 10).sort((a, b) => a.qty - b.qty), [stock])
  const pendingRx = prescriptions.filter((p) => p.status === 'pending')

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders
    return orders.filter((o) => orderStage(o.status) === orderFilter)
  }, [orders, orderFilter])

  const filteredStock = useMemo(() => {
    const q = stockQuery.trim().toLowerCase()
    if (!q) return stock
    return stock.filter((row) => row.name.toLowerCase().includes(q))
  }, [stock, stockQuery])

  const runAction = (
    fn: () => Promise<unknown>,
    message?: string,
    errorMessage = 'Action failed — please retry.',
  ) => {
    startTransition(async () => {
      try {
        await fn()
        if (message) setStatusMessage(message)
        router.refresh()
      } catch {
        setStatusMessage(errorMessage)
      }
    })
  }

  const rejectOrder = (orderId: number, reason: string) =>
    runAction(
      () => runPharmacyAction(orderId, 'reject', { rejectionReason: reason }),
      'Order rejected and re-routed.',
    )

  const markReady = (orderId: number, batchNumber: string, packingPhotoUrl: string) =>
    runAction(
      async () => {
        const ready = await runPharmacyAction(orderId, 'ready', { batchNumber, packingPhotoUrl })
        if (!ready) throw new Error('Missing packing proof')
      },
      'Order marked ready.',
      'Could not mark ready — a batch number and packing photo are required.',
    )

  return (
    <div className="portal">
      <PortalHeader
        role="Pharmacy"
        userName={storeName}
        initials={monogram}
        notificationCount={incomingCount + pendingRx.length}
        onBell={() => setTab(incomingCount > 0 ? 'orders' : 'prescriptions')}
      />

      <div className="wrap portal-body">
        <aside className="portal-side">
          <nav className="portal-nav" aria-label="Pharmacy workspace">
            {navItems.map((item) => {
              const badge =
                item.id === 'orders'
                  ? incomingCount
                  : item.id === 'prescriptions'
                    ? pendingRx.length
                    : item.id === 'inventory'
                      ? lowStock.length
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
                  {badge > 0 && <span className="nav-count tabular-nums">{badge}</span>}
                </button>
              )
            })}
          </nav>

          <div className="portal-side-card">
            <span className="eyebrow">Store status</span>
            <label className="switch-row switch-row--compact">
              <span>
                <strong>{initialOpen ? 'Open now' : 'Closed'}</strong>
                <small>{initialOpen ? 'Accepting orders' : 'Paused'}</small>
              </span>
              <input
                type="checkbox"
                className="switch"
                checked={initialOpen}
                disabled={pending}
                onChange={() =>
                  runAction(
                    () => setStoreStatus(!initialOpen),
                    initialOpen ? 'Store marked closed.' : 'Store reopened.',
                  )
                }
              />
            </label>
            <p>{initialOpen ? hours : 'New orders will route to other pharmacies until you reopen.'}</p>
          </div>
        </aside>

        <main className="portal-main">
          <div className="portal-page-head">
            <div>
              <span className="eyebrow">Pharmacy workspace</span>
              <h1 className="display portal-h1">
                {tab === 'overview' && storeName}
                {tab === 'orders' && 'Orders'}
                {tab === 'inventory' && 'Shelf & Inventory'}
                {tab === 'prescriptions' && 'Prescription Review'}
              </h1>
            </div>
            <div className="store-status">
              <span className={`live-dot${initialOpen ? '' : ' is-off'}`} />
              <span>{initialOpen ? 'Store open' : 'Store closed'}</span>
            </div>
          </div>

          {statusMessage && (
            <div className="portal-banner" role="status">
              <Icon name="check" size={16} />
              <div>
                <strong>{statusMessage}</strong>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setStatusMessage(null)}
              >
                Dismiss
              </button>
            </div>
          )}

          {tab === 'overview' && (
            <>
              <div className="kpi-grid">
                <div className="kpi">
                  <span className="kpi-label">Incoming</span>
                  <strong className="tabular-nums">{incomingCount}</strong>
                  <span className="kpi-foot">
                    <Icon name="clock" size={13} /> Need acceptance
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">In progress</span>
                  <strong className="tabular-nums">{activeCount}</strong>
                  <span className="kpi-foot">
                    <Icon name="package" size={13} /> Preparing &amp; ready
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Low stock</span>
                  <strong className="tabular-nums">{lowStock.length}</strong>
                  <span className="kpi-foot kpi-foot--warn">
                    <Icon name="alert" size={13} /> Below 10 units
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Pending Rx</span>
                  <strong className="tabular-nums">{pendingRx.length}</strong>
                  <span className="kpi-foot">
                    <Icon name="file" size={13} /> Pharmacist review
                  </span>
                </div>
              </div>

              <div className="portal-grid">
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Recent orders</h2>
                      <p className="panel-sub">Accept, prepare, or re-route incoming orders</p>
                    </div>
                    <button type="button" className="text-link" onClick={() => setTab('orders')}>
                      All orders
                      <Icon name="arrow-right" size={14} />
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <div className="panel-empty">
                      <span className="empty-icon"><Icon name="check" size={20} /></span>
                      <strong>No orders yet</strong>
                      <p>New orders matched to {storeName} will appear here.</p>
                    </div>
                  ) : (
                    <ul className="orders-list">
                      {orders.slice(0, 4).map((order) => (
                        <li key={order.id} className="portal-order">
                          <div className="portal-order-head">
                            <div>
                              <strong className="order-number">{order.orderNumber}</strong>
                              <span className="portal-order-time">{order.area}</span>
                            </div>
                            <Badge tone={order.status < 2 ? 'warn' : order.status < 4 ? 'brand' : 'ok'}>
                              {ORDER_STATES[order.status]}
                            </Badge>
                          </div>
                          <div className="portal-order-foot">
                            <div>
                              <span>Total</span>
                              <strong className="tabular-nums">{formatPKR(order.total)}</strong>
                            </div>
                            <div className="portal-order-actions">
                              {order.status < 2 && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    disabled={pending}
                                    onClick={() => runAction(() => runPharmacyAction(order.id, 'accept'))}
                                  >
                                    Accept
                                  </button>
                                  <RejectOrderForm
                                    orderId={order.id}
                                    pending={pending}
                                    onReject={rejectOrder}
                                  />
                                </>
                              )}
                              {order.status === 2 && (
                                <ReadyOrderForm
                                  orderId={order.id}
                                  pending={pending}
                                  onReady={markReady}
                                />
                              )}
                              {order.status === 3 && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={pending}
                                  onClick={() => runAction(() => runPharmacyAction(order.id, 'complete'))}
                                >
                                  Hand to rider
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <aside className="panel panel--aside">
                  <div className="panel-head">
                    <div>
                      <h2>Low stock alerts</h2>
                      <span className="panel-sub">Items below 10 units</span>
                    </div>
                  </div>
                  {lowStock.length === 0 ? (
                    <div className="panel-empty">
                      <span className="empty-icon"><Icon name="check" size={20} /></span>
                      <strong>Stock healthy</strong>
                      <p>No items below 10 units.</p>
                    </div>
                  ) : (
                    <div className="stock-alert-list">
                      {lowStock.slice(0, 6).map((row) => (
                        <div className="stock-alert" key={row.medicineId}>
                          <div>
                            <strong>{row.name}</strong>
                            <span className="tabular-nums">{row.qty} left · exp. {row.expiry}</span>
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={pending}
                            onClick={() =>
                              runAction(
                                () => updateStock(row.medicineId, row.qty + 20, row.price),
                                `Added 20 units to ${row.name}.`,
                              )
                            }
                          >
                            +20
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button type="button" className="text-link panel-link" onClick={() => setTab('inventory')}>
                    Manage full inventory
                    <Icon name="arrow-right" size={14} />
                  </button>
                </aside>
              </div>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Store profile</h2>
                    <span className="panel-sub">Update the details customers see</span>
                  </div>
                </div>
                <form
                  action={async (formData) => {
                    const value = (name: string) => String(formData.get(name) ?? '')
                    await runAction(
                      () =>
                        updatePharmacyProfile(
                          value('name'),
                          value('address'),
                          value('phone'),
                          value('licenseNumber'),
                          value('licenseExpiry'),
                          value('hours'),
                          formData.get('open') === 'on',
                        ),
                      'Store profile updated.',
                      'Profile update failed — check the required fields.',
                    )
                  }}
                  style={{ display: 'grid', gap: 8 }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: 8,
                    }}
                  >
                    <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
                      Store name
                      <input name="name" className="field-input" defaultValue={profile.name} required />
                    </label>
                    <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
                      Address
                      <input name="address" className="field-input" defaultValue={profile.address} required />
                    </label>
                    <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
                      Phone
                      <input name="phone" className="field-input" defaultValue={profile.phone} />
                    </label>
                    <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
                      Licence number
                      <input
                        name="licenseNumber"
                        className="field-input"
                        defaultValue={profile.licenseNumber}
                      />
                    </label>
                    <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
                      Licence expiry
                      <input
                        name="licenseExpiry"
                        type="date"
                        className="field-input tabular-nums"
                        defaultValue={profile.licenseExpiry}
                      />
                    </label>
                    <label className="panel-sub" style={{ display: 'grid', gap: 4 }}>
                      Opening hours
                      <input name="hours" className="field-input" defaultValue={profile.hours} required />
                    </label>
                  </div>
                  <label className="switch-row switch-row--compact">
                    <span>
                      <strong>Accepting orders</strong>
                      <small>Uncheck to pause new orders</small>
                    </span>
                    <input type="checkbox" name="open" className="switch" defaultChecked={profile.open} />
                  </label>
                  <div>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
                      Save profile
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}

          {tab === 'orders' && (
            <>
              <div className="segmented-tabs">
                {(['all', 'incoming', 'preparing', 'ready', 'completed'] as OrderFilter[]).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={orderFilter === filter ? 'is-active' : ''}
                    aria-pressed={orderFilter === filter}
                    onClick={() => setOrderFilter(filter)}
                  >
                    {filter === 'all' ? 'All' : filter[0].toUpperCase() + filter.slice(1)}
                    <span className="tabular-nums">
                      {filter === 'all'
                        ? orders.length
                        : orders.filter((o) => orderStage(o.status) === filter).length}
                    </span>
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="panel">
                  <div className="panel-empty">
                    <span className="empty-icon"><Icon name="package" size={20} /></span>
                    <strong>No orders in this view</strong>
                    <p>Orders matching this stage will appear here.</p>
                  </div>
                </div>
              ) : (
                <ul className="orders-list">
                  {filteredOrders.map((order) => (
                    <li key={order.id} className="portal-order">
                      <div className="portal-order-head">
                        <div>
                          <strong className="order-number">{order.orderNumber}</strong>
                          <span className="portal-order-time">
                            {order.area}
                            {order.rerouted ? ' · re-routed' : ''}
                          </span>
                        </div>
                        <Badge tone={order.status < 2 ? 'warn' : order.status < 4 ? 'brand' : 'ok'}>
                          {ORDER_STATES[order.status]}
                        </Badge>
                      </div>
                      {order.lines.length > 0 && (
                        <ul className="portal-order-items">
                          {order.lines.map((line) => (
                            <li key={line.name}>
                              <span>{line.name}</span>
                              <span className="tabular-nums">× {line.qty}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="portal-order-foot">
                        <div>
                          <span>Order total</span>
                          <strong className="tabular-nums">{formatPKR(order.total)}</strong>
                        </div>
                        <div className="portal-order-actions">
                          {order.status < 2 && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={pending}
                                onClick={() => runAction(() => runPharmacyAction(order.id, 'accept'))}
                              >
                                Accept
                              </button>
                            <RejectOrderForm
                              orderId={order.id}
                              pending={pending}
                              onReject={rejectOrder}
                            />
                          </>
                        )}
                        {order.status === 2 && (
                          <ReadyOrderForm
                            orderId={order.id}
                            pending={pending}
                            onReady={markReady}
                          />
                        )}
                          {order.status === 3 && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={pending}
                              onClick={() => runAction(() => runPharmacyAction(order.id, 'complete'))}
                            >
                              Hand to rider
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {tab === 'inventory' && (
            <>
            <section className="panel">
              <div className="panel-head panel-head--wrap">
                <div>
                  <h2>Live shelf inventory</h2>
                  <span className="panel-sub tabular-nums">
                    {filteredStock.length} medicines · low stock below 10
                  </span>
                </div>
                <label className="inventory-search">
                  <Icon name="search" size={16} />
                  <span className="sr-only">Search inventory</span>
                  <input
                    value={stockQuery}
                    onChange={(event) => setStockQuery(event.target.value)}
                    placeholder="Search inventory"
                  />
                </label>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Medicine</th>
                      <th>Expiry</th>
                      <th>Status</th>
                      <th className="num">Qty</th>
                      <th className="num">Price (PKR)</th>
                      <th className="num">Save</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStock.map((row) => {
                      const status = stockStatus(row.qty)
                      const flag = expiryFlag(row)
                      return (
                        <tr key={row.medicineId}>
                          <td><strong>{row.name}</strong></td>
                          <td>
                            <span className="tabular-nums">{row.expiry}</span>
                            {flag && (
                              <div style={{ marginTop: 4 }}>
                                <Badge tone={flag.tone}>{flag.label}</Badge>
                              </div>
                            )}
                          </td>
                          <td>
                            <span className={`stock-badge stock-badge--${status.tone}`}>
                              <span className="live-dot" aria-hidden="true" />
                              {status.label}
                            </span>
                          </td>
                          <td className="num tabular-nums">{row.qty}</td>
                          <td className="num tabular-nums">{formatPKR(row.price)}</td>
                          <td className="num">
                            <form
                              action={async (formData) => {
                                await updateStock(
                                  row.medicineId,
                                  Number(formData.get('qty')),
                                  Number(formData.get('price')),
                                )
                                router.refresh()
                              }}
                              className="portal-order-actions"
                              style={{ justifyContent: 'flex-end' }}
                            >
                              <input
                                type="number"
                                name="qty"
                                min="0"
                                defaultValue={row.qty}
                                aria-label={`${row.name} stock`}
                                className="field-input"
                              />
                              <input
                                type="number"
                                name="price"
                                min="0"
                                defaultValue={row.price}
                                aria-label={`${row.name} price`}
                                className="field-input"
                              />
                              <button type="submit" className="btn btn-ghost btn-sm">
                                Save
                              </button>
                            </form>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
            <StockImportPanel onImported={() => router.refresh()} />
            </>
          )}

          {tab === 'prescriptions' && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Assigned prescriptions</h2>
                  <p className="panel-sub tabular-nums">{prescriptions.length} files assigned</p>
                </div>
              </div>
              {prescriptions.length === 0 ? (
                <div className="panel-empty">
                  <span className="empty-icon"><Icon name="file" size={20} /></span>
                  <strong>No prescriptions assigned</strong>
                  <p>Uploaded prescriptions routed to your pharmacy will appear here.</p>
                </div>
              ) : (
                <ul className="orders-list">
                  {prescriptions.map((p) => (
                    <li key={p.id} className="portal-order">
                      <div className="portal-order-head">
                        <div>
                          <strong>{p.fileName}</strong>
                          <span className="portal-order-time">
                            {p.customerEmail ?? 'Guest'} · {new Date(p.uploadedAt).toLocaleString()}
                          </span>
                        </div>
                        <Badge tone={p.status === 'approved' ? 'ok' : p.status === 'rejected' ? 'danger' : 'warn'}>
                          {p.status}
                        </Badge>
                      </div>
                      <div style={{ display: 'grid', gap: 6, marginBottom: 10, fontSize: '0.8125rem' }}>
                        {p.orderId && (
                          <span>
                            Order <Link href={`/track?id=${p.orderId}`} className="text-link order-number">#{p.orderId}</Link>
                          </span>
                        )}
                        {p.notes && <span>Notes: {p.notes}</span>}
                        {p.alternatives && <span>Alternatives: {p.alternatives}</span>}
                        {p.rejectionReason && <span>Rejection: {p.rejectionReason}</span>}
                        <a
                          href={`/api/prescriptions/${p.id}/file`}
                          className="text-link"
                          target="_blank"
                          rel="noreferrer"
                        >
                          View document
                        </a>
                      </div>
                      {p.status === 'pending' && <RxApproveForm rx={p} stock={stock} />}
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
