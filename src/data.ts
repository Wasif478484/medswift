export type Category =
  | 'Pain & fever'
  | 'Antibiotics'
  | 'Diabetes'
  | 'Heart'
  | 'Vitamins'
  | 'Baby care'
  | 'Digestive care'

export type Form = 'Tablet' | 'Capsule' | 'Syrup' | 'Injection' | 'Sachet'

export type Tone = 'blue' | 'red' | 'green' | 'amber'

export interface Medicine {
  id: string
  name: string
  brand: string
  salt: string
  strength: string
  form: Form
  pack: string
  category: Category
  rx: boolean
  tone: Tone
}

export interface StockEntry {
  price: number
  qty: number
  expiry: string
}

export interface Pharmacy {
  id: string
  name: string
  monogram: string
  area: string
  address: string
  rating: number
  reviews: number
  open: boolean
  hours: string
  verified: boolean
  // Approximate area-based coordinates for seeded pharmacies, not surveyed addresses.
  lat?: number | null
  lng?: number | null
  distances: Record<AreaId, number>
  stock: Record<string, StockEntry>
}

export type AreaId = 'gulshan' | 'dha' | 'clifton'

export const AREAS: { id: AreaId; label: string; short: string }[] = [
  { id: 'gulshan', label: 'Gulshan-e-Iqbal, Karachi', short: 'Gulshan-e-Iqbal' },
  { id: 'dha', label: 'DHA Phase 6, Karachi', short: 'DHA Phase 6' },
  { id: 'clifton', label: 'Clifton Block 2, Karachi', short: 'Clifton Block 2' },
]

export const CATEGORIES: { name: Category; blurb: string; tone: Tone }[] = [
  { name: 'Pain & fever', blurb: 'Everyday relief', tone: 'red' },
  { name: 'Antibiotics', blurb: 'Prescription only', tone: 'blue' },
  { name: 'Diabetes', blurb: 'Daily management', tone: 'green' },
  { name: 'Heart', blurb: 'Blood pressure & more', tone: 'amber' },
  { name: 'Vitamins', blurb: 'Supplements', tone: 'green' },
  { name: 'Baby care', blurb: 'For little ones', tone: 'blue' },
  { name: 'Digestive care', blurb: 'Stomach & digestion', tone: 'amber' },
]

export const MEDICINES: Medicine[] = [
  {
    id: 'panadol-500',
    name: 'Panadol 500 mg',
    brand: 'GSK',
    salt: 'Paracetamol',
    strength: '500 mg',
    form: 'Tablet',
    pack: '24 tablets',
    category: 'Pain & fever',
    rx: false,
    tone: 'red',
  },
  {
    id: 'panadol-extend',
    name: 'Panadol Extend',
    brand: 'GSK',
    salt: 'Paracetamol',
    strength: '665 mg',
    form: 'Tablet',
    pack: '18 tablets',
    category: 'Pain & fever',
    rx: false,
    tone: 'red',
  },
  {
    id: 'augmentin-625',
    name: 'Augmentin 625 mg',
    brand: 'GSK',
    salt: 'Amoxicillin + clavulanate',
    strength: '625 mg',
    form: 'Tablet',
    pack: '14 tablets',
    category: 'Antibiotics',
    rx: true,
    tone: 'blue',
  },
  {
    id: 'calpol-250',
    name: 'Calpol 250 mg/5 ml',
    brand: 'GSK',
    salt: 'Paracetamol',
    strength: '250 mg/5 ml',
    form: 'Syrup',
    pack: '60 ml bottle',
    category: 'Baby care',
    rx: false,
    tone: 'amber',
  },
  {
    id: 'glycomet-500',
    name: 'Glycomet 500 mg',
    brand: 'USV',
    salt: 'Metformin',
    strength: '500 mg',
    form: 'Tablet',
    pack: '30 tablets',
    category: 'Diabetes',
    rx: true,
    tone: 'green',
  },
  {
    id: 'humulin-70-30',
    name: 'Humulin 70/30',
    brand: 'Lilly',
    salt: 'Human insulin',
    strength: '100 IU/ml',
    form: 'Injection',
    pack: '10 ml vial',
    category: 'Diabetes',
    rx: true,
    tone: 'green',
  },
  {
    id: 'concor-5',
    name: 'Concor 5 mg',
    brand: 'Merck',
    salt: 'Bisoprolol',
    strength: '5 mg',
    form: 'Tablet',
    pack: '30 tablets',
    category: 'Heart',
    rx: true,
    tone: 'amber',
  },
  {
    id: 'risek-20',
    name: 'Risek 20 mg',
    brand: 'Getz',
    salt: 'Omeprazole',
    strength: '20 mg',
    form: 'Capsule',
    pack: '14 capsules',
    category: 'Digestive care',
    rx: false,
    tone: 'blue',
  },
  {
    id: 'surbex-z',
    name: 'Surbex Z',
    brand: 'Abbott',
    salt: 'Multivitamin + zinc',
    strength: '30 tabs',
    form: 'Tablet',
    pack: '30 tablets',
    category: 'Vitamins',
    rx: false,
    tone: 'green',
  },
  {
    id: 'uprise-d3',
    name: 'Uprise D3 200,000',
    brand: 'PharmEvo',
    salt: 'Cholecalciferol',
    strength: '200,000 IU',
    form: 'Injection',
    pack: '1 ml ampoule',
    category: 'Vitamins',
    rx: false,
    tone: 'amber',
  },
  {
    id: 'ors-nimkol',
    name: 'Nimkol ORS',
    brand: 'Nimir',
    salt: 'Oral rehydration salts',
    strength: '20.5 g',
    form: 'Sachet',
    pack: '1 sachet',
    category: 'Baby care',
    rx: false,
    tone: 'blue',
  },
  {
    id: 'gripe-water',
    name: "Woodward's Gripe Water",
    brand: 'Woodward',
    salt: 'Sodium bicarbonate + dill',
    strength: '130 ml',
    form: 'Syrup',
    pack: '130 ml bottle',
    category: 'Baby care',
    rx: false,
    tone: 'amber',
  },
]

const stock = (
  entries: [string, number, number, string][],
): Record<string, StockEntry> =>
  Object.fromEntries(
    entries.map(([id, price, qty, expiry]) => [id, { price, qty, expiry }]),
  )

export const PHARMACIES: Pharmacy[] = [
  {
    id: 'amin',
    name: 'Amin Pharmacy',
    monogram: 'AP',
    area: 'Gulshan-e-Iqbal',
    address: 'Block 6, Gulshan-e-Iqbal',
    rating: 4.8,
    reviews: 312,
    open: true,
    hours: 'Open until 11:00 pm',
    verified: true,
    lat: 24.922,
    lng: 67.1075,
    distances: { gulshan: 1.1, dha: 14, clifton: 14.4 },
    stock: stock([
      ['panadol-500', 145, 24, 'Mar 2027'],
      ['panadol-extend', 210, 16, 'Jun 2027'],
      ['augmentin-625', 1450, 9, 'Jan 2027'],
      ['calpol-250', 165, 7, 'Sep 2027'],
      ['glycomet-500', 195, 32, 'Apr 2027'],
      ['humulin-70-30', 1650, 5, 'Feb 2027'],
      ['concor-5', 480, 14, 'Aug 2027'],
      ['surbex-z', 480, 6, 'May 2027'],
      ['uprise-d3', 650, 12, 'Nov 2027'],
      ['ors-nimkol', 60, 40, 'Dec 2027'],
    ]),
  },
  {
    id: 'sehat',
    name: 'Sehat Medical Store',
    monogram: 'SM',
    area: 'Gulshan-e-Iqbal',
    address: 'Block 13-D, Gulshan-e-Iqbal',
    rating: 4.6,
    reviews: 188,
    open: true,
    hours: 'Open 24 hours',
    verified: true,
    lat: 24.915,
    lng: 67.082,
    distances: { gulshan: 1.6, dha: 12.6, clifton: 12.4 },
    stock: stock([
      ['panadol-500', 138, 36, 'Feb 2027'],
      ['panadol-extend', 205, 10, 'Jun 2027'],
      ['augmentin-625', 1425, 12, 'Mar 2027'],
      ['calpol-250', 160, 9, 'Jul 2027'],
      ['glycomet-500', 190, 18, 'Jan 2027'],
      ['humulin-70-30', 1620, 3, 'Apr 2027'],
      ['surbex-z', 465, 14, 'Aug 2027'],
      ['ors-nimkol', 55, 22, 'Oct 2027'],
      ['gripe-water', 220, 11, 'Mar 2027'],
    ]),
  },
  {
    id: 'dawa',
    name: 'Dawa House',
    monogram: 'DH',
    area: 'DHA Phase 6',
    address: 'Khayaban-e-Bukhari, DHA Phase 6',
    rating: 4.9,
    reviews: 421,
    open: true,
    hours: 'Open until 12:00 am',
    verified: true,
    lat: 24.802,
    lng: 67.0618,
    distances: { gulshan: 13.5, dha: 0.2, clifton: 3.5 },
    stock: stock([
      ['panadol-500', 150, 18, 'May 2027'],
      ['augmentin-625', 1460, 6, 'Jan 2027'],
      ['calpol-250', 170, 12, 'Sep 2027'],
      ['humulin-70-30', 1680, 7, 'Feb 2027'],
      ['concor-5', 490, 9, 'Aug 2027'],
      ['risek-20', 335, 22, 'Jun 2027'],
      ['surbex-z', 495, 8, 'May 2027'],
      ['uprise-d3', 665, 5, 'Nov 2027'],
      ['ors-nimkol', 65, 30, 'Dec 2027'],
    ]),
  },
  {
    id: 'care',
    name: 'Care Pharmacy',
    monogram: 'CP',
    area: 'Clifton',
    address: 'Block 2, Clifton',
    rating: 4.5,
    reviews: 96,
    open: false,
    hours: 'Opens 9:00 am',
    verified: true,
    lat: 24.8135,
    lng: 67.0305,
    distances: { gulshan: 14.1, dha: 3.5, clifton: 0.1 },
    stock: stock([
      ['panadol-500', 142, 26, 'Mar 2027'],
      ['augmentin-625', 1440, 8, 'Feb 2027'],
      ['glycomet-500', 192, 14, 'Apr 2027'],
      ['concor-5', 475, 6, 'Aug 2027'],
      ['risek-20', 330, 19, 'Jun 2027'],
      ['gripe-water', 215, 13, 'Mar 2027'],
    ]),
  },
  {
    id: 'medplus',
    name: 'MedPlus Pharmacy',
    monogram: 'MP',
    area: 'Gulshan-e-Iqbal',
    address: 'Block 2, Gulshan-e-Iqbal',
    rating: 4.7,
    reviews: 254,
    open: true,
    hours: 'Open until 11:30 pm',
    verified: true,
    lat: 24.9268,
    lng: 67.119,
    distances: { gulshan: 2.3, dha: 15, clifton: 15.5 },
    stock: stock([
      ['panadol-500', 143, 31, 'Apr 2027'],
      ['panadol-extend', 208, 12, 'Jun 2027'],
      ['calpol-250', 162, 15, 'Sep 2027'],
      ['glycomet-500', 188, 24, 'Feb 2027'],
      ['risek-20', 325, 17, 'Jul 2027'],
      ['surbex-z', 470, 20, 'May 2027'],
      ['uprise-d3', 640, 9, 'Nov 2027'],
      ['ors-nimkol', 58, 35, 'Dec 2027'],
      ['gripe-water', 218, 8, 'Mar 2027'],
    ]),
  },
]

export interface Offer {
  medicine: Medicine
  pharmacy: Pharmacy
  price: number
  qty: number
  expiry: string
  distanceKm: number
  etaMin: number
}

export const deliveryFee = 49
export const freeDeliveryOver = 1500

export const etaFor = (km: number) => Math.round(12 + km * 4)
export const etaRange = (km: number) => {
  const eta = etaFor(km)
  return `${eta}–${eta + 6} min`
}

export function pharmacyDistance(pharmacy: Pharmacy, area: AreaId) {
  return pharmacy.distances[area]
}

export function nearestPharmacies(area: AreaId) {
  return [...PHARMACIES].sort(
    (a, b) => pharmacyDistance(a, area) - pharmacyDistance(b, area),
  )
}

export function offersFor(
  query: string,
  area: AreaId,
  category?: Category | null,
): Offer[] {
  const q = query.trim().toLowerCase()
  const medicines = MEDICINES.filter((m) => {
    const matchesQuery =
      !q ||
      `${m.name} ${m.brand} ${m.salt} ${m.category}`
        .toLowerCase()
        .includes(q)
    const matchesCategory = !category || m.category === category
    return matchesQuery && matchesCategory
  })

  const offers: Offer[] = []
  for (const pharmacy of PHARMACIES) {
    const km = pharmacyDistance(pharmacy, area)
    for (const medicine of medicines) {
      const entry = pharmacy.stock[medicine.id]
      if (!entry) continue
      offers.push({
        medicine,
        pharmacy,
        price: entry.price,
        qty: entry.qty,
        expiry: entry.expiry,
        distanceKm: km,
        etaMin: etaFor(km),
      })
    }
  }
  return offers
}

export type SortMode = 'best' | 'cheapest' | 'fastest' | 'nearest'

export function sortOffers(offers: Offer[], mode: SortMode): Offer[] {
  const copy = [...offers]
  switch (mode) {
    case 'cheapest':
      return copy.sort((a, b) => a.price - b.price)
    case 'fastest':
      return copy.sort((a, b) => a.etaMin - b.etaMin)
    case 'nearest':
      return copy.sort((a, b) => a.distanceKm - b.distanceKm)
    default:
      return copy.sort(
        (a, b) =>
          Number(b.pharmacy.open) - Number(a.pharmacy.open) ||
          a.distanceKm - b.distanceKm ||
          a.price - b.price,
      )
  }
}

export interface OrderLine {
  medicine: Medicine
  qty: number
  price: number
}

export type PaymentMethod = 'cod' | 'card' | 'wallet'

export interface Order {
  id: string
  pharmacy: Pharmacy
  lines: OrderLine[]
  subtotal: number
  fee: number
  total: number
  payment: PaymentMethod
  area: AreaId
  status: number
}

export const ORDER_STATES = [
  'Order placed',
  'Pharmacy matched',
  'Pharmacy accepted',
  'Ready for pickup',
  'Out for delivery',
  'Delivered',
] as const

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cod: 'Cash on Delivery (COD)',
  card: 'Card payment',
  wallet: 'Wallet payment',
}

export type PortalOrderStatus =
  | 'incoming'
  | 'preparing'
  | 'ready'
  | 'completed'

export interface PortalOrder {
  id: string
  customer: string
  area: string
  items: { name: string; qty: number }[]
  total: number
  payment: 'Cash' | 'Card' | 'Wallet'
  placed: string
  status: PortalOrderStatus
}

export const INITIAL_PHARMACY_ORDERS: PortalOrder[] = [
  {
    id: 'MS-2481',
    customer: 'Ayesha K.',
    area: 'Gulshan Block 6',
    items: [
      { name: 'Panadol 500 mg', qty: 2 },
      { name: 'Nimkol ORS', qty: 1 },
    ],
    total: 399,
    payment: 'Cash',
    placed: '2 min ago',
    status: 'incoming',
  },
  {
    id: 'MS-2479',
    customer: 'Bilal R.',
    area: 'Gulshan Block 13-D',
    items: [
      { name: 'Augmentin 625 mg', qty: 1 },
      { name: 'Calpol 250 mg/5 ml', qty: 1 },
    ],
    total: 1615,
    payment: 'Card',
    placed: '6 min ago',
    status: 'incoming',
  },
  {
    id: 'MS-2476',
    customer: 'Fatima N.',
    area: 'Gulshan Block 2',
    items: [
      { name: 'Surbex Z', qty: 1 },
      { name: 'Panadol 500 mg', qty: 1 },
    ],
    total: 674,
    payment: 'Wallet',
    placed: '11 min ago',
    status: 'incoming',
  },
  {
    id: 'MS-2472',
    customer: 'Hasan A.',
    area: 'Gulshan Block 7',
    items: [{ name: 'Concor 5 mg', qty: 2 }],
    total: 1009,
    payment: 'Cash',
    placed: '24 min ago',
    status: 'preparing',
  },
  {
    id: 'MS-2468',
    customer: 'Mariam S.',
    area: 'Gulshan Block 10',
    items: [
      { name: 'Glycomet 500 mg', qty: 1 },
      { name: 'Uprise D3', qty: 1 },
    ],
    total: 894,
    payment: 'Card',
    placed: '38 min ago',
    status: 'ready',
  },
  {
    id: 'MS-2459',
    customer: 'Usman T.',
    area: 'Gulshan Block 5',
    items: [{ name: 'Panadol Extend', qty: 3 }],
    total: 679,
    payment: 'Cash',
    placed: '1 hr ago',
    status: 'completed',
  },
]

export const REVENUE_WEEK = [
  { day: 'Mon', value: 32180 },
  { day: 'Tue', value: 41260 },
  { day: 'Wed', value: 38940 },
  { day: 'Thu', value: 47120 },
  { day: 'Fri', value: 44310 },
  { day: 'Sat', value: 52640 },
  { day: 'Sun', value: 48250 },
]

export const TOP_MEDICINES = [
  { name: 'Panadol 500 mg', units: 142 },
  { name: 'Nimkol ORS', units: 96 },
  { name: 'Surbex Z', units: 44 },
  { name: 'Augmentin 625 mg', units: 38 },
]

export interface RiderJob {
  id: string
  pickup: string
  drop: string
  customer: string
  distanceKm: number
  pay: number
  cash: number
  items: number
}

export const ACTIVE_RIDER_JOB: RiderJob = {
  id: 'MS-2481',
  pickup: 'Amin Pharmacy · Block 6',
  drop: 'Gulshan Block 6',
  customer: 'Ayesha K.',
  distanceKm: 2.4,
  pay: 180,
  cash: 399,
  items: 3,
}

export const RIDER_QUEUE: RiderJob[] = [
  {
    id: 'MS-2483',
    pickup: 'Sehat Medical Store · Block 13-D',
    drop: 'Gulshan Block 13-D',
    customer: 'Bilal R.',
    distanceKm: 1.2,
    pay: 140,
    cash: 1615,
    items: 2,
  },
  {
    id: 'MS-2486',
    pickup: 'Dawa House · DHA Phase 6',
    drop: 'DHA Phase 6',
    customer: 'Sana M.',
    distanceKm: 3.1,
    pay: 220,
    cash: 0,
    items: 1,
  },
]

export const RIDER_WEEK = [
  { day: 'Mon', value: 8 },
  { day: 'Tue', value: 10 },
  { day: 'Wed', value: 12 },
  { day: 'Thu', value: 9 },
  { day: 'Fri', value: 14 },
  { day: 'Sat', value: 16 },
  { day: 'Sun', value: 14 },
]

export interface Verification {
  id: string
  pharmacy: string
  owner: string
  area: string
  licence: string
  submitted: string
  notes: string
}

export const VERIFICATIONS: Verification[] = [
  {
    id: 'v1',
    pharmacy: 'Hilal Pharmacy',
    owner: 'Nadeem A.',
    area: 'Gulshan Block 4',
    licence: 'SK-2026-0184',
    submitted: '2 hours ago',
    notes: 'New branch. Licence and premises photos uploaded.',
  },
  {
    id: 'v2',
    pharmacy: 'Shifa Medicos',
    owner: 'Rabia H.',
    area: 'DHA Phase 2',
    licence: 'SK-2026-0191',
    submitted: '5 hours ago',
    notes: 'Re-submission after address correction.',
  },
  {
    id: 'v3',
    pharmacy: 'Noor Care Pharmacy',
    owner: 'Imran S.',
    area: 'Clifton Block 5',
    licence: 'SK-2026-0203',
    submitted: 'Yesterday',
    notes: 'Licence expires in 11 months. Cold-chain storage confirmed.',
  },
  {
    id: 'v4',
    pharmacy: 'Green Cross Pharmacy',
    owner: 'Sadia M.',
    area: 'Gulshan Block 9',
    licence: 'SK-2026-0210',
    submitted: 'Yesterday',
    notes: 'First application. Two documents on file.',
  },
]

export const FLAGGED = [
  {
    id: 'f1',
    title: 'Unregistered batch',
    detail: 'Panadol 500 mg · Sehat Medical Store',
    age: '18 min ago',
  },
  {
    id: 'f2',
    title: 'Licence expiring',
    detail: 'Care Pharmacy · 14 days left',
    age: '2 hours ago',
  },
]

export function stockStatus(qty: number) {
  if (qty === 0) return { label: 'Out of stock', tone: 'muted' as const }
  if (qty < 10) return { label: `Only ${qty} left`, tone: 'warn' as const }
  return { label: `${qty} in stock`, tone: 'ok' as const }
}

export function formatPKR(value: number) {
  return `Rs ${value.toLocaleString('en-PK')}`
}

export function lowStockFor(pharmacy: Pharmacy) {
  return Object.entries(pharmacy.stock)
    .filter(([, entry]) => entry.qty < 10)
    .map(([id, entry]) => ({ medicine: MEDICINES.find((m) => m.id === id), entry }))
    .filter((row): row is { medicine: Medicine; entry: StockEntry } =>
      Boolean(row.medicine),
    )
}
