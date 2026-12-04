import { randomInt } from 'node:crypto'
import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { Resend } from 'resend'
import { getDb } from '../../../../../src/db/client'
import { getStaffRole } from '../../../../../src/db/staff'
import { isStaffRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'
import { verificationTokens } from '../../../../../src/db/schema'

const CODE_TTL_MS = 10 * 60 * 1000

export async function POST(request: Request) {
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
  const code = String(randomInt(100000, 1000000)).padStart(6, '0')
  const expires = new Date(Date.now() + CODE_TTL_MS)

  await db.delete(verificationTokens).where(eq(verificationTokens.identifier, identifier))
  await db.insert(verificationTokens).values({ identifier, token: code, expires })
  await logAudit(db, {
    actorEmail: staff.email,
    actorRole: staff.role,
    action: 'mobileCodeRequested',
    entityType: 'staff',
    entityId: staff.email,
  }) // never log the code itself

  const resendKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  if (resendKey && from) {
    const resend = new Resend(resendKey)
    await resend.emails.send({
      from,
      to: staff.email,
      subject: 'Your MedSwift sign-in code',
      text: `Your MedSwift sign-in code is ${code}. It expires in 10 minutes.`,
    })
    return NextResponse.json({ ok: true, sent: true })
  }

  // Safe fallback: no email provider configured.
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Email delivery is not configured' }, { status: 503 })
  }
  console.log(`[MedSwift] mobile sign-in code for ${staff.email}: ${code}`)
  return NextResponse.json({ ok: true, sent: false, code })
}
