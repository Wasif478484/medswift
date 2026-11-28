import { NextResponse } from 'next/server'
import { getDb } from '../../../../../src/db/client'
import { getStaffRole } from '../../../../../src/db/staff'
import { signMobileToken } from '../../../../../src/auth-mobile'

export async function POST(request: Request) {
  let email = ''
  try {
    const body = await request.json()
    email = String(body.email ?? '').trim().toLowerCase()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (!email) return NextResponse.json({ error: 'Email required' }, { status: 400 })

  const staff = await getStaffRole(await getDb(), email)
  if (!staff) return NextResponse.json({ error: 'Email is not on the staff allowlist' }, { status: 403 })

  const token = await signMobileToken({
    email: staff.email,
    role: staff.role,
    pharmacyId: staff.pharmacyId,
    riderId: staff.riderId,
  })
  return NextResponse.json({
    token,
    role: staff.role,
    email: staff.email,
    pharmacyId: staff.pharmacyId,
    riderId: staff.riderId,
  })
}
