import { redirect } from 'next/navigation'
import { auth } from '../../src/auth'
import { getDb } from '../../src/db/client'
import {
  listAllVerifications,
  listFlags,
  listRiderApplications,
  listStaff,
} from '../../src/db/admin'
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
  const [verifications, riderApplications, flags, staff, metrics] = await Promise.all([
    listAllVerifications(db),
    listRiderApplications(db, 'pending'),
    listFlags(db, false),
    listStaff(db),
    getAdminMetrics(db),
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
    />
  )
}
