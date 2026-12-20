import { NextResponse } from 'next/server'
import { and, eq, gt } from 'drizzle-orm'
import { getDb } from '../../../../../src/db/client'
import { getStaffRole } from '../../../../../src/db/staff'
import { signMobileToken } from '../../../../../src/auth-mobile'
import { isStaffRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'
import { verificationTokens } from '../../../../../src/db/schema'
import { rateLimitResponse } from '../../../../../src/rate-limit'

const CODE_TTL_MS = 10 * 60 * 1000
const MAX_ATTEMPTS = 10
const attempts = new Map<string, { count: number; resetAt: number }>()

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, { key: 'auth-mobile-token', limit: 60, windowMs: 60_000 })
  if (limited) return limited
  let email = ''
  let code = ''
  try {
    const body = await request.json()
    email = String(body.email ?? '').trim().toLowerCase()
    code = String(body.code ?? '').trim()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  // Bare-email token minting is gone; a one-time code sent to the staff mailbox is required.
  if (!email) return NextResponse.json({ error: 'Email required' }, { status: 400 })
  if (!/^\d{6}$/.test(code)) return NextResponse.json({ error: 'Six-digit code required' }, { status: 400 })

  const db = await getDb()
  const staff = await getStaffRole(db, email)
  if (!staff || !isStaffRole(staff.role)) {
    return NextResponse.json({ error: 'Email is not on the staff allowlist' }, { status: 403 })
  }

  const identifier = `mobile:${staff.email.toLowerCase()}`
  const now = Date.now()
  const recent = attempts.get(identifier)
  if (recent && recent.resetAt > now) {
    if (recent.count >= MAX_ATTEMPTS) return NextResponse.json({ error: 'Too many attempts' }, { status: 429 })
    recent.count += 1
  } else {
    attempts.set(identifier, { count: 1, resetAt: now + CODE_TTL_MS })
  }

  // Conditional DELETE is the single-use gate: only one concurrent request can consume a code.
  const consumed = await db
    .delete(verificationTokens)
    .where(
      and(
        eq(verificationTokens.identifier, identifier),
        eq(verificationTokens.token, code),
        gt(verificationTokens.expires, new Date()),
      ),
    )
    .returning()
  if (!consumed[0]) return NextResponse.json({ error: 'Invalid or expired code' }, { status: 401 })

  const token = await signMobileToken({
    email: staff.email,
    role: staff.role,
    pharmacyId: staff.pharmacyId,
    riderId: staff.riderId,
  })
  await logAudit(db, {
    actorEmail: staff.email,
    actorRole: staff.role,
    action: 'mobileTokenIssued',
    entityType: 'staff',
    entityId: staff.email,
  })
  return NextResponse.json({
    token,
    role: staff.role,
    email: staff.email,
    pharmacyId: staff.pharmacyId,
    riderId: staff.riderId,
  })
}

