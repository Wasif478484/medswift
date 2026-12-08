'use server'

import { randomUUID } from 'node:crypto'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { and, eq, inArray } from 'drizzle-orm'
import { auth } from '../../../src/auth'
import { getDb } from '../../../src/db/client'
import { verifications } from '../../../src/db/schema'
import { putPrivateFile } from '../../../src/db/files'
import { extensionFor, sniffFileType } from '../../../src/db/security'
import { AREAS } from '../../../src/data'

const MAX_LICENCE_BYTES = 10 * 1024 * 1024
const BLOCKING_STATUSES = ['pending', 'changesRequested', 'approved']

function requiredText(value: FormDataEntryValue | null, label: string): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new Error(`${label} is required`)
  if (text.length > 200) throw new Error(`${label} is too long`)
  return text
}

export async function submitPharmacyOnboarding(formData: FormData) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  if (session.user.role === 'pharmacy') redirect('/pharmacy')
  const email = session.user.email
  if (!email) redirect('/sign-in')

  const pharmacy = requiredText(formData.get('pharmacy'), 'Pharmacy name')
  const owner = requiredText(formData.get('owner'), 'Owner name')
  const area = requiredText(formData.get('area'), 'Area')
  const address = requiredText(formData.get('address'), 'Address')
  const phone = requiredText(formData.get('phone'), 'Phone')
  const licence = requiredText(formData.get('licence'), 'Licence number')
  if (!AREAS.some((item) => item.id === area)) throw new Error('Invalid area')

  const file = formData.get('licenceFile')
  if (!(file instanceof File) || file.size === 0) throw new Error('Licence document is required')
  if (file.size > MAX_LICENCE_BYTES) throw new Error('Licence document must be 10 MB or smaller')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const detected = sniffFileType(bytes)
  if (!detected) throw new Error('Licence document must be a PDF, JPG, PNG or WebP file')

  const db = await getDb()
  const existing = await db
    .select({ id: verifications.id })
    .from(verifications)
    .where(and(eq(verifications.applicantEmail, email), inArray(verifications.status, BLOCKING_STATUSES)))
    .then((rows) => rows[0])
  if (existing) {
    revalidatePath('/onboarding/pharmacy')
    redirect('/onboarding/pharmacy')
  }

  const documentUrl = await putPrivateFile(`${randomUUID()}.${extensionFor(detected)}`, bytes, detected)
  await db.insert(verifications).values({
    id: randomUUID(),
    pharmacy,
    owner,
    area,
    licence,
    submitted: new Date().toISOString(),
    notes: '',
    status: 'pending',
    applicantEmail: email,
    documentUrl,
    address,
    phone,
  })

  revalidatePath('/onboarding/pharmacy')
  redirect('/onboarding/pharmacy')
}
