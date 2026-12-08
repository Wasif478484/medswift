import { desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { auth } from '../../../src/auth'
import { claimsFromRequest } from '../../../src/auth-mobile'
import { getDb } from '../../../src/db/client'
import { notifications } from '../../../src/db/schema'

async function callerEmail(request: Request): Promise<string | null> {
  const session = await auth()
  if (session?.user?.email) return session.user.email
  return (await claimsFromRequest(request))?.email ?? null
}

export async function GET(request: Request) {
  const email = await callerEmail(request)
  if (!email) return NextResponse.json({ notifications: [], unreadCount: 0 })

  const db = await getDb()
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.recipientEmail, email))
    .orderBy(desc(notifications.createdAt))
    .limit(15)

  return NextResponse.json({
    notifications: rows,
    unreadCount: rows.filter((row) => !row.read).length,
  })
}

export async function POST(request: Request) {
  const email = await callerEmail(request)
  if (!email) return NextResponse.json({ ok: true })

  const db = await getDb()
  await db
    .update(notifications)
    .set({ read: true })
    .where(eq(notifications.recipientEmail, email))

  return NextResponse.json({ ok: true })
}
