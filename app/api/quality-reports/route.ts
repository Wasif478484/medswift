import { randomUUID } from 'node:crypto'
import { auth } from '../../../src/auth'
import { claimsFromRequest } from '../../../src/auth-mobile'
import { getDb } from '../../../src/db/client'
import { putPrivateFile } from '../../../src/db/files'
import { getOrderRecord } from '../../../src/db/order-access'
import { createQualityReport, isQualityReason } from '../../../src/db/quality'
import { safeStorageName, sniffFileType } from '../../../src/db/security'

const MAX_BYTES = 8 * 1024 * 1024

async function callerEmail(request: Request) {
  const session = await auth().catch(() => null)
  if (session?.user?.email) return session.user.email
  const claims = await claimsFromRequest(request).catch(() => null)
  return claims?.email ?? null
}

export async function POST(request: Request) {
  const email = await callerEmail(request)
  const multipart = (request.headers.get('content-type') ?? '').includes('multipart/form-data')

  let input: Record<string, unknown>
  let photo: File | null = null
  if (multipart) {
    const form = await request.formData().catch(() => null)
    if (!form) return Response.json({ error: 'Malformed form' }, { status: 400 })
    input = {
      orderId: form.get('orderId'),
      token: form.get('token'),
      reason: form.get('reason'),
      notes: form.get('notes'),
    }
    const file = form.get('photo')
    if (file instanceof File && file.size > 0) photo = file
  } else {
    input = await request.json().catch(() => ({}))
  }

  const orderId = Number(input.orderId)
  if (!Number.isInteger(orderId)) return Response.json({ error: 'Invalid order' }, { status: 400 })
  if (!isQualityReason(input.reason)) return Response.json({ error: 'Invalid reason' }, { status: 400 })

  const queryToken = new URL(request.url).searchParams.get('token')
  const token = (typeof input.token === 'string' && input.token) || queryToken || null
  const db = await getDb()
  const record = await getOrderRecord(db, orderId)
  if (!record) return Response.json({ error: 'Not found' }, { status: 404 })
  const ownsByEmail = !!email && record.customerEmail === email
  const ownsByToken = !!token && record.trackToken === token
  if (!ownsByEmail && !ownsByToken) {
    const known = !!email || !!token
    return Response.json({ error: known ? 'Forbidden' : 'Unauthorized' }, { status: known ? 403 : 401 })
  }

  let photoUrl: string | null = null
  if (photo) {
    if (photo.size > MAX_BYTES) return Response.json({ error: 'Photo too large' }, { status: 400 })
    const bytes = new Uint8Array(await photo.arrayBuffer())
    const contentType = sniffFileType(bytes)
    if (!contentType || contentType === 'application/pdf') {
      return Response.json({ error: 'Unsupported photo type' }, { status: 400 })
    }
    try {
      // putPrivateFile sanitizes the name; it never returns a public path.
      photoUrl = await putPrivateFile(safeStorageName(randomUUID(), contentType), bytes, contentType)
    } catch {
      return Response.json({ error: 'Could not store the photo' }, { status: 503 })
    }
  }

  const notes = typeof input.notes === 'string' && input.notes.trim() ? input.notes.slice(0, 2000) : null
  const report = await createQualityReport(db, {
    orderId: record.id,
    customerEmail: email ?? record.customerEmail ?? '',
    pharmacyId: record.pharmacyId,
    reason: input.reason,
    notes,
    photoUrl,
  })
  return Response.json({ ok: true, id: report.id })
}
