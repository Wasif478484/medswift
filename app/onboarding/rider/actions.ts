'use server'

import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { and, eq, inArray } from 'drizzle-orm'
import { auth } from '../../../src/auth'
import { getDb } from '../../../src/db/client'
import { riderApplications } from '../../../src/db/schema'

const VEHICLE_TYPES = ['Motorcycle', 'Bicycle', 'Car']
const BLOCKING_STATUSES = ['pending', 'changesRequested', 'approved']

function requiredText(value: FormDataEntryValue | null, label: string): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new Error(`${label} is required`)
  if (text.length > 200) throw new Error(`${label} is too long`)
  return text
}

export async function submitRiderOnboarding(formData: FormData) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  if (session.user.role === 'rider') redirect('/rider')
  const email = session.user.email
  if (!email) redirect('/sign-in')

  const name = requiredText(formData.get('name'), 'Name')
  const phone = requiredText(formData.get('phone'), 'Phone')
  const vehicleType = requiredText(formData.get('vehicleType'), 'Vehicle type')
  if (!VEHICLE_TYPES.includes(vehicleType)) throw new Error('Invalid vehicle type')
  const vehicleNumber = requiredText(formData.get('vehicleNumber'), 'Vehicle number')
  const cnicDigits = requiredText(formData.get('cnicNumber'), 'CNIC number').replace(/\D/g, '')
  if (!/^\d{13}$/.test(cnicDigits)) throw new Error('CNIC must be 13 digits')
  const cnicNumber = `${cnicDigits.slice(0, 5)}-${cnicDigits.slice(5, 12)}-${cnicDigits.slice(12)}`

  const db = await getDb()
  const existing = await db
    .select({ id: riderApplications.id })
    .from(riderApplications)
    .where(and(eq(riderApplications.applicantEmail, email), inArray(riderApplications.status, BLOCKING_STATUSES)))
    .then((rows) => rows[0])
  if (existing) {
    revalidatePath('/onboarding/rider')
    redirect('/onboarding/rider')
  }

  await db.insert(riderApplications).values({
    id: randomUUID(),
    applicantEmail: email,
    name,
    phone,
    vehicleType,
    vehicleNumber,
    cnicNumber,
    status: 'pending',
  })

  revalidatePath('/onboarding/rider')
  redirect('/onboarding/rider')
}
