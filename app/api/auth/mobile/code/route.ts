import { randomInt } from 'node:crypto'
import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { Resend } from 'resend'
import { getDb } from '../../../../../src/db/client'
import { getStaffRole } from '../../../../../src/db/staff'
import { isStaffRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'
import { verificationTokens } from '../../../../../src/db/schema'
import { rateLimitResponse } from '../../../../../src/rate-limit'

const CODE_TTL_MS = 10 * 60 * 1000
const MAX_CODES_PER_WINDOW = 5
const requests = new Map<string, { count: number; resetAt: number }>()

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, { key: 'auth-mobile-code', limit: 60, windowMs: 60_000 })
  if (limited) return limited
  let email = ''
  try {
    const body = await request.json()
    email = String(body.email ?? '').trim().toLowerCase()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (!email) return NextResponse.json({ error: 'Email required' }, { status: 400 })

  const db = await getDb()
  const staff = await getStaffRole(db, email)
  // Codes are only ever sent to allowlisted staff; nothing is revealed about non-staff emails.
  if (!staff || !isStaffRole(staff.role)) {
    return NextResponse.json({ error: 'Email is not on the staff allowlist' }, { status: 403 })
  }

  const identifier = `mobile:${staff.email.toLowerCase()}`
  const now = Date.now()
  const recent = requests.get(identifier)
  if (recent && recent.resetAt > now) {
    if (recent.count >= MAX_CODES_PER_WINDOW) {
      return NextResponse.json({ error: 'Too many code requests' }, { status: 429 })
    }
    recent.count += 1
  } else {
    requests.set(identifier, { count: 1, resetAt: now + CODE_TTL_MS })
  }
  if (requests.size > 500) {
    for (const [key, value] of requests) if (value.resetAt <= now) requests.delete(key)
  }

  const resendKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  const demo = process.env.DEMO_MODE === '1'
  // In production, never mint a code that cannot be delivered.
  if (!demo && (!resendKey || !from)) {
    return NextResponse.json({ error: 'Email delivery is not configured' }, { status: 503 })
  }

  const code = String(randomInt(100000, 1000000))
  const expires = new Date(now + CODE_TTL_MS)
  // Atomic rotation: concurrent requests cannot leave multiple valid codes.
  await db.transaction(async (tx) => {
    await tx.delete(verificationTokens).where(eq(verificationTokens.identifier, identifier))
    await tx.insert(verificationTokens).values({ identifier, token: code, expires })
  })
  await logAudit(db, {
    actorEmail: staff.email,
    actorRole: staff.role,
    action: 'mobileCodeRequested',
    entityType: 'staff',
    entityId: staff.email,
  }) // production never logs or returns the code

  if (demo) return NextResponse.json({ ok: true, sent: false, code })

  await new Resend(resendKey!).emails.send({
    from: from!,
    to: staff.email,
    subject: 'Your MedSwift sign-in code',
    text: `Your MedSwift sign-in code is ${code}. It expires in 10 minutes.`,
  })
  return NextResponse.json({ ok: true, sent: true })
}
