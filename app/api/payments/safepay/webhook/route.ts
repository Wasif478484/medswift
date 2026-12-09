import { createHash } from 'node:crypto'
import { and, eq, ne } from 'drizzle-orm'
import { getDb } from '../../../../../src/db/client'
import { orders, paymentWebhookEvents } from '../../../../../src/db/schema'
import { verifySafepayWebhook } from '../../../../../src/payments/safepay'
import { notifyPharmacyOrderPaid } from '../../../../../src/db/notifications'

// Only the signed Safepay webhook can mark an order paid; the browser redirect is never trusted.
export async function POST(request: Request) {
  const rawBody = await request.text()
  const signature = request.headers.get('x-sfpy-signature')
  const secret = process.env.SAFEPAY_WEBHOOK_SECRET ?? ''
  if (!verifySafepayWebhook(rawBody, signature, secret)) {
    return Response.json({ error: 'Invalid signature' }, { status: 400 })
  }

  let event: { id?: unknown; type?: unknown; data?: Record<string, unknown> }
  try {
    event = JSON.parse(rawBody)
  } catch {
    return Response.json({ error: 'Malformed payload' }, { status: 400 })
  }

  const eventId =
    typeof event.id === 'string' && event.id
      ? event.id
      : createHash('sha256').update(rawBody).digest('hex')

  const db = await getDb()
  const inserted = await db
    .insert(paymentWebhookEvents)
    .values({ eventId, provider: 'safepay' })
    .onConflictDoNothing()
    .returning()
  // Duplicate delivery: acknowledge without repeating business logic.
  if (!inserted[0]) return Response.json({ ok: true, duplicate: true })

  const type = String(event.type ?? '')
  const data = event.data ?? {}
  const trackerData = data.tracker as { token?: string } | string | undefined
  const tracker = typeof trackerData === 'string' ? trackerData : trackerData?.token ?? null

  if (type === 'payment.succeeded' && data.success !== false && tracker) {
    const paid = await db.transaction(async (tx) => {
      const row = await tx.select().from(orders).where(eq(orders.paymentTracker, tracker)).then((r) => r[0])
      if (!row) return null
      if (row.paymentStatus === 'paid') return row
      const [updated] = await tx
        .update(orders)
        .set({
          paymentStatus: 'paid',
          paidAt: new Date(),
          status: row.status < 1 ? 1 : row.status,
          paymentRef: tracker,
        })
        .where(and(eq(orders.id, row.id), ne(orders.paymentStatus, 'paid')))
        .returning()
      return updated ?? row
    })
    if (paid) {
      await db.update(paymentWebhookEvents).set({ orderId: paid.id }).where(eq(paymentWebhookEvents.eventId, eventId))
      await notifyPharmacyOrderPaid(db, paid.pharmacyId, paid.id, paid.orderNumber).catch(() => {})
    }
  } else if (type === 'payment.failed' && tracker) {
    await db
      .update(orders)
      .set({ paymentStatus: 'failed' })
      .where(and(eq(orders.paymentTracker, tracker), eq(orders.paymentStatus, 'pending_payment')))
  }

  return Response.json({ ok: true })
}
