import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import { listOrdersForPharmacy } from '../../src/db/orders'
import { listPrescriptionsForPharmacy } from '../../src/db/prescriptions'
import { medicines, pharmacies, stockEntries } from '../../src/db/schema'
import { PharmacyShell } from './PharmacyShell'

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
        expiryDate: stockEntries.expiryDate,
      })
      .from(stockEntries)
      .innerJoin(medicines, eq(stockEntries.medicineId, medicines.id))
      .where(eq(stockEntries.pharmacyId, pharmacyId)),
    db.select().from(pharmacies).where(eq(pharmacies.id, pharmacyId)),
  ])

  const storeRow = store[0]

  return (
    <PharmacyShell
      storeName={storeRow?.name ?? session.user.email ?? 'Pharmacy'}
      monogram={storeRow?.monogram ?? 'PH'}
      hours={storeRow?.hours ?? 'Open daily'}
      initialOpen={storeRow?.open ?? false}
      profile={{
        name: storeRow?.name ?? '',
        address: storeRow?.address ?? '',
        phone: storeRow?.phone ?? '',
        licenseNumber: storeRow?.licenseNumber ?? '',
        licenseExpiry: storeRow?.licenseExpiry ?? '',
        hours: storeRow?.hours ?? '',
        open: storeRow?.open ?? false,
      }}
      orders={orders.filter(Boolean).map((o) => ({
        id: o!.id,
        orderNumber: o!.orderNumber,
        status: o!.status,
        rerouted: o!.rerouted,
        total: o!.total,
        area: o!.area,
        placedAt: new Date(o!.placedAt).toISOString(),
        lines: o!.lines.map((l) => ({ name: l.medicine.name, qty: l.qty })),
      }))}
      stock={stock.map((s) => ({
        ...s,
        expiryDate: s.expiryDate ? new Date(s.expiryDate).toISOString() : null,
      }))}
      prescriptions={prescriptions.map((p) => ({
        id: p.id,
        fileName: p.fileName,
        status: p.status,
        uploadedAt: new Date(p.uploadedAt).toISOString(),
        customerEmail: p.customerEmail ?? null,
        orderId: p.orderId ?? null,
        notes: p.notes ?? null,
        alternatives: p.alternatives ?? null,
        rejectionReason: p.rejectionReason ?? null,
        reviewedBy: p.reviewedBy ?? null,
        reviewedAt: p.reviewedAt ? new Date(p.reviewedAt).toISOString() : null,
      }))}
    />
  )
}
