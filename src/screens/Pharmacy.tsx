import { useMemo, useState } from 'react'
import {
  MEDICINES,
  PHARMACIES,
  REVENUE_WEEK,
  TOP_MEDICINES,
  formatPKR,
  stockStatus,
} from '../data'
import type { Medicine, PortalOrder, StockEntry } from '../data'
import { Badge, PortalHeader } from '../components'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { Icon } from '../icons'
import type { IconName } from '../icons'

type PharmacyTab = 'overview' | 'orders' | 'inventory' | 'insights'
type OrderAction = 'accept' | 'reject' | 'ready' | 'complete'
type OrderFilter = 'incoming' | 'preparing' | 'ready' | 'completed'

const navItems: { id: PharmacyTab; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'orders', label: 'Orders', icon: 'package' },
  { id: 'inventory', label: 'Inventory', icon: 'store' },
  { id: 'insights', label: 'Insights', icon: 'trend' },
]

const paymentIcons: Record<PortalOrder['payment'], IconName> = {
  Cash: 'cash',
  Card: 'card',
  Wallet: 'wallet',
}

const statusTone: Record<PortalOrder['status'], 'warn' | 'brand' | 'ok' | 'neutral'> = {
  incoming: 'warn',
  preparing: 'brand',
  ready: 'ok',
  completed: 'neutral',
}

const statusLabel: Record<PortalOrder['status'], string> = {
  incoming: 'New',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
}

function OrderCard({
  order,
  onAction,
}: {
  order: PortalOrder
  onAction: (id: string, action: OrderAction) => void
}) {
  return (
    <article className="portal-order">
      <div className="portal-order-head">
        <div>
          <span className="mono-id">{order.id}</span>
          <span className="portal-order-time">{order.placed}</span>
        </div>
        <Badge tone={statusTone[order.status]}>{statusLabel[order.status]}</Badge>
      </div>
      <div className="portal-order-customer">
        <span className="avatar avatar--soft">{order.customer.slice(0, 1)}</span>
        <div>
          <strong>{order.customer}</strong>
          <span>{order.area}</span>
        </div>
        <span className="portal-order-pay">
          <Icon name={paymentIcons[order.payment]} size={15} />
          {order.payment}
        </span>
      </div>
      <ul className="portal-order-items">
        {order.items.map((item) => (
          <li key={item.name}>
            <span>{item.name}</span>
            <span>× {item.qty}</span>
          </li>
        ))}
      </ul>
      <div className="portal-order-foot">
        <div>
          <span>Order total</span>
          <strong>{formatPKR(order.total)}</strong>
        </div>
        <div className="portal-order-actions">
          {order.status === 'incoming' && (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onAction(order.id, 'reject')}
              >
                Reject
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onAction(order.id, 'accept')}
              >
                Accept order
              </button>
            </>
          )}
          {order.status === 'preparing' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onAction(order.id, 'ready')}
            >
              Mark ready
            </button>
          )}
          {order.status === 'ready' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onAction(order.id, 'complete')}
            >
              Handed to rider
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

export function PharmacyPortal({
  orders,
  open,
  stockQty,
  onToggleOpen,
  onOrderAction,
  onRestock,
  onUploadStock,
  onHome,
  onToast,
}: {
  orders: PortalOrder[]
  open: boolean
  stockQty: Record<string, number>
  onToggleOpen: () => void
  onOrderAction: (id: string, action: OrderAction) => void
  onRestock: (medicineId: string) => void
  onUploadStock: (fileName: string) => void
  onHome: () => void
  onToast: (message: string) => void
}) {
  const [tab, setTab] = useState<PharmacyTab>('overview')
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('incoming')
  const [stockQuery, setStockQuery] = useState('')
  const pharmacy = PHARMACIES[0]

  const incoming = orders.filter((order) => order.status === 'incoming')
  const counts = {
    incoming: incoming.length,
    preparing: orders.filter((order) => order.status === 'preparing').length,
    ready: orders.filter((order) => order.status === 'ready').length,
    completed: orders.filter((order) => order.status === 'completed').length,
  }

  const lowStock = useMemo(
    () =>
      Object.entries(pharmacy.stock)
        .map(([id, entry]) => ({
          medicine: MEDICINES.find((item) => item.id === id),
          qty: stockQty[id] ?? entry.qty,
          entry,
        }))
        .filter(
          (row): row is { medicine: Medicine; qty: number; entry: StockEntry } =>
            Boolean(row.medicine) && row.qty < 10,
        )
        .sort((a, b) => a.qty - b.qty),
    [pharmacy, stockQty],
  )

  const inventory = useMemo(() => {
    const q = stockQuery.trim().toLowerCase()
    return Object.entries(pharmacy.stock)
      .map(([id, entry]) => {
        const medicine = MEDICINES.find((item) => item.id === id)
        return medicine ? { medicine, entry, qty: stockQty[id] ?? entry.qty } : null
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .filter(
        (row) =>
          !q ||
          `${row.medicine.name} ${row.medicine.category} ${row.medicine.salt}`
            .toLowerCase()
            .includes(q),
      )
  }, [pharmacy, stockQty, stockQuery])

  const maxRevenue = Math.max(...REVENUE_WEEK.map((item) => item.value))
  const maxUnits = Math.max(...TOP_MEDICINES.map((item) => item.units))
  const filteredOrders = orders.filter((order) => order.status === orderFilter)
  const today = new Intl.DateTimeFormat('en-PK', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  return (
    <div className="portal">
      <PortalHeader
        role="Pharmacy"
        userName="Amin Khan"
        initials="AK"
        notificationCount={counts.incoming}
        onHome={onHome}
        onBell={() => onToast(`${counts.incoming} new orders need a decision.`)}
      />

      <div className="wrap portal-body">
        <aside className="portal-side">
          <nav className="portal-nav" aria-label="Pharmacy portal">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => setTab(item.id)}
              >
                <Icon name={item.icon} size={17} />
                {item.label}
                {item.id === 'orders' && counts.incoming > 0 && (
                  <span className="nav-count">{counts.incoming}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="portal-side-card">
            <span className="eyebrow">Store status</span>
            <label className="switch-row switch-row--compact">
              <span>
                <strong>{open ? 'Open now' : 'Closed'}</strong>
                <small>{open ? 'Accepting orders' : 'Matching paused'}</small>
              </span>
              <input
                type="checkbox"
                className="switch"
                checked={open}
                onChange={onToggleOpen}
              />
            </label>
            <p>{open ? pharmacy.hours : 'You will not receive new orders until you reopen.'}</p>
          </div>
        </aside>

        <main className="portal-main">
          <div className="portal-page-head">
            <div>
              <span className="eyebrow">{today}</span>
              <h1 className="display portal-h1">
                {tab === 'overview' && 'Today at Amin Pharmacy.'}
                {tab === 'orders' && 'Orders.'}
                {tab === 'inventory' && 'Stock & prices.'}
                {tab === 'insights' && 'How the week is going.'}
              </h1>
            </div>
            {tab === 'overview' && (
              <div className="store-status">
                <span className={`live-dot${open ? '' : ' is-off'}`} />
                <span>{open ? 'Store open' : 'Store closed'}</span>
              </div>
            )}
            {tab === 'inventory' && (
              <label className="btn btn-ink btn-sm upload-btn">
                <input
                  type="file"
                  className="sr-only"
                  accept=".xlsx,.xls,.csv"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) onUploadStock(file.name)
                    event.target.value = ''
                  }}
                />
                <Icon name="upload" size={16} />
                Upload stock (Excel)
              </label>
            )}
          </div>

          {tab === 'overview' && (
            <>
              <div className="kpi-grid">
                <div className="kpi">
                  <span className="kpi-label">New orders</span>
                  <strong>{counts.incoming}</strong>
                  <span className="kpi-foot">
                    <Icon name="clock" size={13} /> Need a decision
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Revenue today</span>
                  <strong>{formatPKR(48250)}</strong>
                  <span className="kpi-foot kpi-foot--ok">
                    <Icon name="trend" size={13} /> 12% vs last week
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Low stock</span>
                  <strong>{lowStock.length}</strong>
                  <span className="kpi-foot kpi-foot--warn">
                    <Icon name="alert" size={13} /> Below 10 units
                  </span>
                </div>
                <div className="kpi">
                  <span className="kpi-label">Store rating</span>
                  <strong>4.8</strong>
                  <span className="kpi-foot">
                    <Icon name="star" size={13} /> 312 reviews
                  </span>
                </div>
              </div>

              {!open && (
                <div className="portal-banner">
                  <Icon name="power" size={18} />
                  <div>
                    <strong>Your store is closed.</strong>
                    <span>New orders will be matched to other pharmacies until you reopen.</span>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={onToggleOpen}>
                    Reopen store
                  </button>
                </div>
              )}

              <div className="portal-grid">
                <section className="panel">
                  <div className="panel-head">
                    <div>
                      <h2>Incoming orders</h2>
                      <span className="panel-sub">Accept or reject in one tap. Rejected orders re-route.</span>
                    </div>
                    <button type="button" className="text-link" onClick={() => { setTab('orders'); setOrderFilter('incoming') }}>
                      View all
                      <Icon name="arrow-right" size={14} />
                    </button>
                  </div>
                  {incoming.length === 0 ? (
                    <div className="panel-empty">
                      <span className="empty-icon"><Icon name="check" size={22} /></span>
                      <strong>All caught up</strong>
                      <p>New orders will appear here as soon as matching finds your store.</p>
                    </div>
                  ) : (
                    <div className="portal-order-list">
                      {incoming.slice(0, 2).map((order) => (
                        <OrderCard key={order.id} order={order} onAction={onOrderAction} />
                      ))}
                    </div>
                  )}
                </section>

                <aside className="panel panel--aside">
                  <div className="panel-head">
                    <div>
                      <h2>Stock alerts</h2>
                      <span className="panel-sub">Running low on fast movers</span>
                    </div>
                  </div>
                  {lowStock.length === 0 ? (
                    <div className="panel-empty">
                      <span className="empty-icon"><Icon name="check" size={22} /></span>
                      <strong>Stock is healthy</strong>
                      <p>No medicines below 10 units.</p>
                    </div>
                  ) : (
                    <div className="stock-alert-list">
                      {lowStock.slice(0, 4).map((row) => (
                        <div className="stock-alert" key={row.medicine.id}>
                          <div>
                            <strong>{row.medicine.name}</strong>
                            <span>{row.qty} left · expires {row.entry.expiry}</span>
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onRestock(row.medicine.id)}
                          >
                            +24
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    className="text-link panel-link"
                    onClick={() => setTab('inventory')}
                  >
                    Open inventory
                    <Icon name="arrow-right" size={14} />
                  </button>
                </aside>
              </div>
            </>
          )}

          {tab === 'orders' && (
            <>
              <div className="segmented-tabs">
                {(['incoming', 'preparing', 'ready', 'completed'] as OrderFilter[]).map(
                  (filter) => (
                    <button
                      key={filter}
                      type="button"
                      className={orderFilter === filter ? 'is-active' : ''}
                      aria-pressed={orderFilter === filter}
                      onClick={() => setOrderFilter(filter)}
                    >
                      {statusLabel[filter]}
                      <span>{counts[filter]}</span>
                    </button>
                  ),
                )}
              </div>
              {filteredOrders.length === 0 ? (
                <div className="panel panel--empty">
                  <div className="panel-empty">
                    <span className="empty-icon"><Icon name="package" size={22} /></span>
                    <strong>No {statusLabel[orderFilter].toLowerCase()} orders</strong>
                    <p>Orders in this state will appear here.</p>
                  </div>
                </div>
              ) : (
                <div className="orders-list">
                  {filteredOrders.map((order) => (
                    <OrderCard key={order.id} order={order} onAction={onOrderAction} />
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'inventory' && (
            <section className="panel">
              <div className="panel-head panel-head--wrap">
                <div>
                  <h2>Live inventory</h2>
                  <span className="panel-sub">{inventory.length} medicines listed · updated by this store</span>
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
                <Table className="data-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Medicine</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                      <TableHead>Expiry</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead><span className="sr-only">Action</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inventory.map(({ medicine, entry, qty }) => {
                      const status = stockStatus(qty)
                      return (
                        <TableRow key={medicine.id}>
                          <TableCell>
                            <div className="table-medicine">
                              <span className={`table-dot table-dot--${medicine.tone}`} />
                              <div>
                                <strong>{medicine.name}</strong>
                                <span>{medicine.pack} · {medicine.form}</span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{medicine.category}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatPKR(entry.price)}</TableCell>
                          <TableCell className="text-right tabular-nums">{qty}</TableCell>
                          <TableCell className={entry.expiry === 'Jan 2027' ? 'expiry-warn' : ''}>
                            {entry.expiry}
                            {entry.expiry === 'Jan 2027' && <span className="expiry-tag">Soon</span>}
                          </TableCell>
                          <TableCell>
                            <span className={`stock-badge stock-badge--${status.tone}`}>
                              <span className="live-dot" aria-hidden="true" />
                              {status.label}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onRestock(medicine.id)}
                            >
                              Restock
                            </button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              {inventory.length === 0 && (
                <p className="table-empty">No medicines match “{stockQuery}”.</p>
              )}
              <p className="table-note">
                <Icon name="upload" size={14} />
                Bulk updates are available from an Excel sheet with columns for medicine, price, stock and expiry.
              </p>
            </section>
          )}

          {tab === 'insights' && (
            <div className="insights-grid">
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>How did revenue move this week?</h2>
                    <span className="panel-sub">Last 7 days · delivery and pickup combined</span>
                  </div>
                  <span className="insight-total">{formatPKR(REVENUE_WEEK.reduce((sum, item) => sum + item.value, 0))}</span>
                </div>
                <div className="bar-chart" role="img" aria-label="Revenue by day for the last seven days">
                  {REVENUE_WEEK.map((item) => (
                    <div className="bar-col" key={item.day}>
                      <span className="bar-value">{Math.round(item.value / 1000)}k</span>
                      <span
                        className="bar"
                        style={{ height: `${Math.max(12, (item.value / maxRevenue) * 100)}%` }}
                      />
                      <span className="bar-label">{item.day}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>What is leaving the shelf?</h2>
                    <span className="panel-sub">Units dispensed this week</span>
                  </div>
                </div>
                <div className="top-list">
                  {TOP_MEDICINES.map((item) => (
                    <div className="top-row" key={item.name}>
                      <div>
                        <span>{item.name}</span>
                        <strong>{item.units}</strong>
                      </div>
                      <span className="top-track">
                        <span style={{ width: `${(item.units / maxUnits) * 100}%` }} />
                      </span>
                    </div>
                  ))}
                </div>
                <div className="insight-callout">
                  <Icon name="trend" size={18} />
                  <p>
                    Repeat orders made up 38% of this week&apos;s revenue. Refill
                    reminders are bringing customers back.
                  </p>
                </div>
              </section>

              <section className="panel panel--wide">
                <div className="panel-head">
                  <div>
                    <h2>Order mix</h2>
                    <span className="panel-sub">How customers are paying you this week</span>
                  </div>
                </div>
                <div className="mix-grid">
                  <div className="mix-row">
                    <span>Cash on delivery</span>
                    <span className="mix-track"><span style={{ width: '62%' }} /></span>
                    <strong>62%</strong>
                  </div>
                  <div className="mix-row">
                    <span>Card</span>
                    <span className="mix-track"><span style={{ width: '26%' }} /></span>
                    <strong>26%</strong>
                  </div>
                  <div className="mix-row">
                    <span>Mobile wallet</span>
                    <span className="mix-track"><span style={{ width: '12%' }} /></span>
                    <strong>12%</strong>
                  </div>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
