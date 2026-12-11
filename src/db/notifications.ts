import { and, eq } from 'drizzle-orm'
import { notifications, pharmacies, staff } from './schema'
import type { Db } from './types'

export interface NotificationInput {
  recipientEmail: string
  title: string
  body: string
  entityId?: string | null
}

async function sendEmail(input: NotificationInput) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  if (!key || !from) return
  try {
    const { Resend } = await import('resend')
    await new Resend(key).emails.send({
      from,
      to: input.recipientEmail,
      subject: input.title,
      text: input.body,
    })
  } catch {
    // In-app record is the source of truth; email is best effort.
  }
}

export async function createNotification(db: Db, input: NotificationInput) {
  await db.insert(notifications).values({
    recipientEmail: input.recipientEmail,
    title: input.title,
    body: input.body,
    entityId: input.entityId ?? null,
  })
  await sendEmail(input)
}

// COD orders enter the pharmacy queue immediately; de-duplicated so idempotent replays stay quiet.
export async function notifyPharmacyOrderPlaced(
  db: Db,
  pharmacyId: string,
  orderId: number,
  orderNumber: string,
) {
  const [store, recipients] = await Promise.all([
    db.select().from(pharmacies).where(eq(pharmacies.id, pharmacyId)).then((r) => r[0]),
    db.select().from(staff).where(eq(staff.pharmacyId, pharmacyId)),
  ])
  const title = 'New COD order'
  for (const recipientEmail of [...new Set(recipients.map((row) => row.email))]) {
    const existing = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientEmail, recipientEmail),
          eq(notifications.entityId, String(orderId)),
          eq(notifications.title, title),
        ),
      )
      .then((r) => r[0])
    if (existing) continue
    await createNotification(db, {
      recipientEmail,
      title,
      body: `Order ${orderNumber} is waiting at ${store?.name ?? 'your pharmacy'} for preparation.`,
      entityId: String(orderId),
    })
  }
}

export async function notifyPharmacyOrderPaid(
  db: Db,
  pharmacyId: string,
  orderId: number,
  orderNumber: string,
) {
  const [store, recipients] = await Promise.all([
    db.select().from(pharmacies).where(eq(pharmacies.id, pharmacyId)).then((r) => r[0]),
    db.select().from(staff).where(eq(staff.pharmacyId, pharmacyId)),
  ])
  const emails = [...new Set(recipients.map((row) => row.email))]
  for (const recipientEmail of emails) {
    await createNotification(db, {
      recipientEmail,
      title: 'New paid order',
      body: `Order ${orderNumber} is paid and waiting at ${store?.name ?? 'your pharmacy'}.`,
      entityId: String(orderId),
    })
  }
}
