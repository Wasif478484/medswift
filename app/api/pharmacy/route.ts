import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import { listOrdersForPharmacy, pharmacyAction } from '../../../src/db/orders'
import { listPrescriptions } from '../../../src/db/prescriptions'
import { setPrescriptionStatus } from '../../../src/db/prescriptions'
import { claimsFromRequest } from '../../../src/auth-mobile'

function requirePharmacy(claims: { role: string; pharmacyId?: string | null } | null) {
  if (!claims || claims.role !== 'pharmacy' || !claims.pharmacyId) return null
  return claims.pharmacyId
}

export async function GET(request: Request) {
  const claims = await claimsFromRequest(request)
  const pharmacyId = requirePharmacy(claims)
  if (!pharmacyId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const db = await getDb()
  const [orders, prescriptions] = await Promise.all([
    listOrdersForPharmacy(db, pharmacyId),
    listPrescriptions(db),
  ])
  return NextResponse.json({ orders, prescriptions })
}

export async function POST(request: Request) {
  const claims = await claimsFromRequest(request)
  if (!claims || claims.role !== 'pharmacy') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const db = await getDb()
  if (body.type === 'order') {
    const order = await pharmacyAction(db, Number(body.orderId), body.action)
    return NextResponse.json(order)
  }
  if (body.type === 'prescription') {
    await setPrescriptionStatus(db, String(body.id), body.status)
    return NextResponse.json({ ok: true })
  }
  return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
}
