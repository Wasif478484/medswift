import { and, desc, eq, isNotNull } from 'drizzle-orm'
import { auth } from '../../../../../src/auth'
import { claimsFromRequest } from '../../../../../src/auth-mobile'
import { requireApiRole } from '../../../../../src/auth-guards'
import { getDb } from '../../../../../src/db/client'
import { getPrivateFile } from '../../../../../src/db/files'
import { canReadOrder, getOrderRecord } from '../../../../../src/db/order-access'
import { qualityReports } from '../../../../../src/db/schema'
import { sniffFileType } from '../../../../../src/db/security'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await getDb()
  const record = await getOrderRecord(db, id)
  if (!record) return new Response('Not found', { status: 404 })

  const token = new URL(request.url).searchParams.get('token')
  const staff = await requireApiRole(request, 'pharmacy', 'rider', 'admin')
  const session = await auth().catch(() => null)
  const claims = await claimsFromRequest(request).catch(() => null)
  const email = session?.user?.email ?? claims?.email ?? null
  // shortcut: serves the newest photo on the order, not a specific report.
  const identity = staff
    ? { email: staff.email, role: staff.role, pharmacyId: staff.pharmacyId, riderId: staff.riderId }
    : { email, role: email ? ('customer' as const) : null }
  if (!canReadOrder(record, identity, token)) return new Response('Forbidden', { status: 403 })

  const [report] = await db
    .select({ photoUrl: qualityReports.photoUrl })
    .from(qualityReports)
    .where(and(eq(qualityReports.orderId, record.id), isNotNull(qualityReports.photoUrl)))
    .orderBy(desc(qualityReports.id))
    .limit(1)
  if (!report?.photoUrl) return new Response('Not found', { status: 404 })

  let bytes: Uint8Array
  try {
    bytes = await getPrivateFile(report.photoUrl)
  } catch {
    return new Response('Not found', { status: 404 })
  }
  const contentType = sniffFileType(bytes) ?? 'application/octet-stream'
  return new Response(bytes as unknown as BodyInit, {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': 'attachment; filename="quality-photo"',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
