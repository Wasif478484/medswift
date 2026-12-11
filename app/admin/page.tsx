import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import {
  listAllVerifications,
  listFlags,
  listMedicines,
  listOnlineRiders,
  listPromoCodes,
  listQualityReports,
  listReadyUnassignedOrders,
  listRiderApplications,
  listStaff,
} from '../../src/db/admin'
import { getAdminAnalytics, getAdminPayouts, listAuditLog, listLiveOrders } from '../../src/db/analytics'
import { getAdminMetrics } from '../../src/db/metrics'
import { listPrescriptions } from '../../src/db/prescriptions'
import { AdminShell } from './AdminShell'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== 'admin') redirect('/sign-in')
  const db = await getDb()
  const unassignedRx = await listPrescriptions(db).then((rows) =>
    rows.filter((r) => r.assignedPharmacyId === null),
  )
  const [
    verifications,
    riderApplications,
    flags,
    staff,
    metrics,
    qualityReports,
    medicines,
    promoCodes,
    readyOrders,
    onlineRiders,
    payouts,
    analytics,
    liveOrders,
    auditEntries,
  ] = await Promise.all([
    listAllVerifications(db),
    listRiderApplications(db, 'pending'),
    listFlags(db, false),
    listStaff(db),
    getAdminMetrics(db),
    listQualityReports(db),
    listMedicines(db),
    listPromoCodes(db),
    listReadyUnassignedOrders(db),
    listOnlineRiders(db),
    getAdminPayouts(db),
    getAdminAnalytics(db),
    listLiveOrders(db),
    listAuditLog(db),
  ])

  return (
    <AdminShell
      userEmail={session.user.email ?? 'Admin'}
      metrics={metrics}
      verifications={verifications}
      riderApplications={riderApplications.map((a) => ({
        id: a.id,
        applicantEmail: a.applicantEmail,
        name: a.name,
        phone: a.phone,
        vehicleType: a.vehicleType,
        vehicleNumber: a.vehicleNumber,
        cnicNumber: a.cnicNumber,
      }))}
      staff={staff}
      flags={flags}
      unassignedRx={unassignedRx.map((r) => ({
        id: r.id,
        fileName: r.fileName,
        status: r.status,
      }))}
      qualityReports={qualityReports.map((r) => ({
        id: r.id,
        orderId: r.orderId,
        pharmacyName: r.pharmacyName ?? r.pharmacyId,
        reason: r.reason,
        notes: r.notes,
        photoUrl: r.photoUrl,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      }))}
      medicines={medicines}
      promoCodes={promoCodes.map((c) => ({
        code: c.code,
        discountType: c.discountType,
        discountValue: c.discountValue,
        maxDiscount: c.maxDiscount,
        minOrder: c.minOrder,
        active: c.active,
        expiresAt: c.expiresAt?.toISOString() ?? null,
      }))}
      readyOrders={readyOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        area: o.area,
        pharmacyName: o.pharmacyName,
        total: o.total,
        placedAt: o.placedAt.toISOString(),
      }))}
      onlineRiders={onlineRiders}
      payouts={payouts}
      analytics={analytics}
      liveOrders={liveOrders.map((o) => ({ ...o, placedAt: o.placedAt.toISOString() }))}
      auditEntries={auditEntries.map((e) => ({
        id: e.id,
        actorEmail: e.actorEmail,
        actorRole: e.actorRole,
        action: e.action,
        entityType: e.entityType,
        entityId: e.entityId,
        createdAt: e.createdAt.toISOString(),
      }))}
    />
  )
}

