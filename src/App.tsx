import { useEffect, useMemo, useState } from 'react'
import './App.css'
import {
  ACTIVE_RIDER_JOB,
  FLAGGED,
  INITIAL_PHARMACY_ORDERS,
  MEDICINES,
  PHARMACIES,
  RIDER_QUEUE,
  VERIFICATIONS,
  deliveryFee,
  formatPKR,
  freeDeliveryOver,
} from './data'
import type {
  Order,
  PaymentMethod,
  PortalOrder,
  RiderJob,
  Verification,
} from './data'
import {
  CartDrawer,
  DemoDock,
  Footer,
  RxModal,
  SiteHeader,
  Toast,
} from './components'
import type { CartDetail } from './components'
import { Home } from './screens/Home'
import { Search } from './screens/Search'
import { Track } from './screens/Track'
import { PharmacyPortal } from './screens/Pharmacy'
import { RiderPortal } from './screens/Rider'
import { AdminPortal } from './screens/Admin'
import { System } from './screens/System'
import type { Flag } from './screens/Admin'
import type { CartLine, Screen, SearchParams, ToastMessage } from './types'
import type { AreaId, Category } from './data'

const SCREENS: Screen[] = [
  'home',
  'search',
  'track',
  'pharmacy',
  'rider',
  'admin',
  'system',
]

function readScreen(): Screen {
  const hash = window.location.hash.replace('#', '')
  return SCREENS.includes(hash as Screen) ? (hash as Screen) : 'home'
}

const initialStock = Object.fromEntries(
  Object.entries(PHARMACIES[0].stock).map(([id, entry]) => [id, entry.qty]),
)

function App() {
  const [screen, setScreen] = useState<Screen>(readScreen)
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === 'dark',
  )
  const [area, setArea] = useState<AreaId>('gulshan')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | null>(null)
  const [pharmacyFilter, setPharmacyFilter] = useState<string | null>(null)

  const [cart, setCart] = useState<CartLine[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [rxOpen, setRxOpen] = useState(false)
  const [rxFile, setRxFile] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [order, setOrder] = useState<Order | null>(null)

  const [pharmacyOrders, setPharmacyOrders] =
    useState<PortalOrder[]>(INITIAL_PHARMACY_ORDERS)
  const [pharmacyOpen, setPharmacyOpen] = useState(true)
  const [stockQty, setStockQty] = useState<Record<string, number>>(initialStock)

  const [riderOnline, setRiderOnline] = useState(true)
  const [activeJob, setActiveJob] = useState<RiderJob | null>(ACTIVE_RIDER_JOB)
  const [riderStage, setRiderStage] = useState(0)
  const [riderQueue, setRiderQueue] = useState<RiderJob[]>(RIDER_QUEUE)
  const [riderEarnings, setRiderEarnings] = useState(2840)
  const [riderDeliveries, setRiderDeliveries] = useState(14)

  const [verificationQueue, setVerificationQueue] =
    useState<Verification[]>(VERIFICATIONS)
  const [adminFlags, setAdminFlags] = useState<Flag[]>(FLAGGED)

  const notify = (message: string, tone: 'ok' | 'warn' = 'ok') => {
    setToast({ id: Date.now(), message, tone })
  }

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3600)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('medswift-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    if (window.location.hash.replace('#', '') !== screen) {
      window.history.replaceState(null, '', `#${screen}`)
    }
    window.scrollTo(0, 0)
  }, [screen])

  useEffect(() => {
    const onHashChange = () => setScreen(readScreen())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const go = (next: Screen) => {
    setCartOpen(false)
    setScreen(next)
  }

  const openSearch = (params: SearchParams = {}) => {
    setQuery(params.query ?? '')
    setCategory(params.category ?? null)
    setPharmacyFilter(params.pharmacyId ?? null)
    go('search')
  }

  const goHow = () => {
    if (screen === 'home') {
      document.getElementById('how')?.scrollIntoView({ block: 'start' })
      return
    }
    go('home')
    window.setTimeout(() => {
      document.getElementById('how')?.scrollIntoView({ block: 'start' })
    }, 60)
  }

  const cartDetails = useMemo<CartDetail[]>(
    () =>
      cart
        .map((line) => {
          const pharmacy = PHARMACIES.find((item) => item.id === line.pharmacyId)
          const medicine = MEDICINES.find((item) => item.id === line.medicineId)
          const entry = pharmacy?.stock[line.medicineId]
          if (!pharmacy || !medicine || !entry) return null
          return { medicine, pharmacy, price: entry.price, qty: line.qty }
        })
        .filter((line): line is CartDetail => Boolean(line)),
    [cart],
  )

  const cartCount = cart.reduce((sum, line) => sum + line.qty, 0)

  const addToCart = (medicineId: string, pharmacyId: string) => {
    const medicine = MEDICINES.find((item) => item.id === medicineId)
    const pharmacy = PHARMACIES.find((item) => item.id === pharmacyId)
    const entry = pharmacy?.stock[medicineId]
    if (!medicine || !pharmacy || !entry) return
    if (entry.qty === 0) {
      notify(`${medicine.name} is out of stock at ${pharmacy.name}.`, 'warn')
      return
    }
    if (cart.length > 0 && cart[0].pharmacyId !== pharmacyId) {
      setCart([{ medicineId, pharmacyId, qty: 1 }])
      notify(`Started a new basket with ${pharmacy.name} — one pharmacy per delivery.`, 'warn')
      return
    }
    const existing = cart.find((line) => line.medicineId === medicineId)
    if (existing) {
      if (existing.qty >= entry.qty) {
        notify(`Only ${entry.qty} packs left at ${pharmacy.name}.`, 'warn')
        return
      }
      setCart(
        cart.map((line) =>
          line.medicineId === medicineId ? { ...line, qty: line.qty + 1 } : line,
        ),
      )
    } else {
      setCart([...cart, { medicineId, pharmacyId, qty: 1 }])
    }
    notify(`Added ${medicine.name} from ${pharmacy.name}.`)
  }

  const changeQty = (medicineId: string, delta: number) => {
    const line = cart.find((item) => item.medicineId === medicineId)
    if (!line) return
    const entry = PHARMACIES.find((item) => item.id === line.pharmacyId)?.stock[medicineId]
    if (delta > 0 && entry && line.qty >= entry.qty) {
      notify(`Only ${entry.qty} packs left at this pharmacy.`, 'warn')
      return
    }
    if (line.qty + delta <= 0) {
      setCart(cart.filter((item) => item.medicineId !== medicineId))
      return
    }
    setCart(
      cart.map((item) =>
        item.medicineId === medicineId ? { ...item, qty: item.qty + delta } : item,
      ),
    )
  }

  const removeLine = (medicineId: string) => {
    setCart(cart.filter((item) => item.medicineId !== medicineId))
  }

  const placeOrder = (payment: PaymentMethod) => {
    if (cartDetails.length === 0) return
    const subtotal = cartDetails.reduce((sum, line) => sum + line.price * line.qty, 0)
    const fee = subtotal >= freeDeliveryOver ? 0 : deliveryFee
    const nextOrder: Order = {
      id: `MS-${String(Math.floor(2500 + Math.random() * 400))}`,
      pharmacy: cartDetails[0].pharmacy,
      lines: cartDetails.map((line) => ({
        medicine: line.medicine,
        qty: line.qty,
        price: line.price,
      })),
      subtotal,
      fee,
      total: subtotal + fee,
      payment,
      area,
      status: 1,
    }
    setOrder(nextOrder)
    setCart([])
    setCartOpen(false)
    setRxFile(null)
    setScreen('track')
    notify(`Order ${nextOrder.id} placed. Matching you with ${nextOrder.pharmacy.name}.`)
  }

  const advanceOrder = () => {
    if (!order || order.status >= 5) return
    const next = Math.min(5, order.status + 1)
    setOrder({ ...order, status: next })
    if (next === 5) notify('Delivered. Your order is complete.')
  }

  const handleOrderAction = (
    id: string,
    action: 'accept' | 'reject' | 'ready' | 'complete',
  ) => {
    const target = pharmacyOrders.find((item) => item.id === id)
    if (!target) return
    if (action === 'reject') {
      setPharmacyOrders(pharmacyOrders.filter((item) => item.id !== id))
      notify(`Order ${id} rejected — MedSwift is re-matching it now.`, 'warn')
      return
    }
    const nextStatus =
      action === 'accept'
        ? 'preparing'
        : action === 'ready'
          ? 'ready'
          : 'completed'
    setPharmacyOrders(
      pharmacyOrders.map((item) =>
        item.id === id ? { ...item, status: nextStatus } : item,
      ),
    )
    if (action === 'accept') notify(`Order ${id} accepted. A rider is assigned when it is ready.`)
    if (action === 'ready') notify(`Order ${id} is ready. A rider has been assigned.`)
    if (action === 'complete') notify(`Order ${id} handed to the rider.`)
  }

  const handleRestock = (medicineId: string) => {
    const medicine = MEDICINES.find((item) => item.id === medicineId)
    const base = PHARMACIES[0].stock[medicineId]?.qty ?? 0
    setStockQty({
      ...stockQty,
      [medicineId]: (stockQty[medicineId] ?? base) + 24,
    })
    if (medicine) notify(`${medicine.name} restocked — 24 units added.`)
  }

  const handleUploadStock = (fileName: string) => {
    notify(`${fileName} imported — 42 stock rows updated (demo).`)
  }

  const togglePharmacyOpen = () => {
    const next = !pharmacyOpen
    setPharmacyOpen(next)
    notify(next ? 'Store reopened. You are accepting orders again.' : 'Store closed. New orders will be re-routed.')
  }

  const acceptJob = (job: RiderJob) => {
    if (!riderOnline || activeJob) return
    setActiveJob(job)
    setRiderStage(0)
    setRiderQueue(riderQueue.filter((item) => item.id !== job.id))
    notify(`Delivery ${job.id} accepted. Head to ${job.pickup}.`)
  }

  const advanceJob = () => {
    if (!activeJob) return
    if (riderStage === 0) {
      setRiderStage(1)
      notify('Order collected. Head to the customer.')
      return
    }
    setRiderEarnings(riderEarnings + activeJob.pay)
    setRiderDeliveries(riderDeliveries + 1)
    setActiveJob(null)
    setRiderStage(0)
    notify(`Delivered. ${formatPKR(activeJob.pay)} added to today's earnings.`)
  }

  const toggleRiderOnline = () => {
    const next = !riderOnline
    setRiderOnline(next)
    notify(next ? 'You are online. Nearby jobs will appear here.' : 'You are offline. No new jobs will be offered.')
  }

  const approveVerification = (id: string) => {
    const item = verificationQueue.find((entry) => entry.id === id)
    setVerificationQueue(verificationQueue.filter((entry) => entry.id !== id))
    if (item) notify(`${item.pharmacy} approved. Licence verified and store activated.`)
  }

  const requestChanges = (id: string) => {
    const item = verificationQueue.find((entry) => entry.id === id)
    setVerificationQueue(verificationQueue.filter((entry) => entry.id !== id))
    if (item) notify(`Changes requested from ${item.pharmacy}. The store stays offline.`, 'warn')
  }

  const resolveFlag = (id: string) => {
    setAdminFlags(adminFlags.filter((flag) => flag.id !== id))
    notify('Flag resolved and logged.')
  }

  const header = (
    <SiteHeader
      area={area}
      onArea={setArea}
      cartCount={cartCount}
      onHome={() => go('home')}
      onSearch={() => openSearch({})}
      onHow={goHow}
      onRx={() => setRxOpen(true)}
      onPortal={() => go('pharmacy')}
      onCart={() => setCartOpen(true)}
    />
  )

  const footer = (
    <Footer
      onSearch={() => openSearch({})}
      onRx={() => setRxOpen(true)}
      onHow={goHow}
      onPortal={() => go('pharmacy')}
      onRider={() => go('rider')}
      onAdmin={() => go('admin')}
    />
  )

  return (
    <div className="app">
      {(screen === 'home' || screen === 'search' || screen === 'track') && header}

      {screen === 'home' && (
        <main className="page" key="home">
          <Home
            area={area}
            onArea={setArea}
            onSearch={openSearch}
            onRx={() => setRxOpen(true)}
            onPortal={() => go('pharmacy')}
            onRider={() => go('rider')}
            onAdd={addToCart}
          />
          {footer}
        </main>
      )}

      {screen === 'search' && (
        <main className="page" key="search">
          <Search
            query={query}
            category={category}
            pharmacyFilter={pharmacyFilter}
            area={area}
            onArea={setArea}
            onQuery={setQuery}
            onCategory={setCategory}
            onPharmacy={setPharmacyFilter}
            onHome={() => go('home')}
            onAdd={addToCart}
            onRx={() => setRxOpen(true)}
            onCart={() => setCartOpen(true)}
            onResetScope={() => {
              setQuery('')
              setCategory(null)
              setPharmacyFilter(null)
            }}
          />
          {footer}
        </main>
      )}

      {screen === 'track' && (
        <main className="page" key="track">
          <Track
            order={order}
            onHome={() => go('home')}
            onSearch={() => openSearch({})}
            onAdvance={advanceOrder}
            onToast={notify}
          />
        </main>
      )}

      {screen === 'pharmacy' && (
        <main className="page page--portal" key="pharmacy">
          <PharmacyPortal
            orders={pharmacyOrders}
            open={pharmacyOpen}
            stockQty={stockQty}
            onToggleOpen={togglePharmacyOpen}
            onOrderAction={handleOrderAction}
            onRestock={handleRestock}
            onUploadStock={handleUploadStock}
            onHome={() => go('home')}
            onToast={notify}
          />
        </main>
      )}

      {screen === 'rider' && (
        <main className="page page--portal" key="rider">
          <RiderPortal
            online={riderOnline}
            activeJob={activeJob}
            stage={riderStage}
            queue={riderQueue}
            earnings={riderEarnings}
            deliveries={riderDeliveries}
            onToggleOnline={toggleRiderOnline}
            onAcceptJob={acceptJob}
            onAdvanceJob={advanceJob}
            onHome={() => go('home')}
            onToast={notify}
          />
        </main>
      )}

      {screen === 'admin' && (
        <main className="page page--portal" key="admin">
          <AdminPortal
            queue={verificationQueue}
            flags={adminFlags}
            onApprove={approveVerification}
            onRequestChanges={requestChanges}
            onResolveFlag={resolveFlag}
            onHome={() => go('home')}
            onToast={notify}
          />
        </main>
      )}

      {screen === 'system' && (
        <main className="page" key="system">
          <System onHome={() => go('home')} />
        </main>
      )}

      <DemoDock
        screen={screen}
        dark={dark}
        onTheme={() => setDark((value) => !value)}
        onNavigate={go}
      />

      {cartOpen && (
        <CartDrawer
          lines={cartDetails}
          area={area}
          rxFile={rxFile}
          onArea={setArea}
          onClose={() => setCartOpen(false)}
          onQty={changeQty}
          onRemove={removeLine}
          onSearch={() => {
            setCartOpen(false)
            openSearch({})
          }}
          onRx={() => setRxOpen(true)}
          onPlace={placeOrder}
        />
      )}

      {rxOpen && (
        <RxModal
          fileName={rxFile}
          onFile={(name) => {
            setRxFile(name)
            notify('Prescription attached. A pharmacist will review it (demo).')
          }}
          onClose={() => setRxOpen(false)}
        />
      )}

      {toast && <Toast key={toast.id} message={toast.message} tone={toast.tone} />}
    </div>
  )
}

export default App
