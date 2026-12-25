import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { auth } from '../../../../../src/auth'
import { claimsFromRequest } from '../../../../../src/auth-mobile'
import { getDb } from '../../../../../src/db/client'
import { getPrescription, getPrescriptionDocument } from '../../../../../src/db/prescriptions'
import { requireApiRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'

const CONTENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await getDb()
  const prescription = await getPrescription(db, id)
  if (!prescription) return new Response('Not found', { status: 404 })

  const session = await auth().catch(() => null)
  const claims = await claimsFromRequest(request).catch(() => null)
  const callerEmail = session?.user?.email ?? claims?.email ?? null
  const role = session?.user?.role ?? claims?.role ?? null
  const isOwner = !!callerEmail && prescription.customerEmail === callerEmail
  const staff = await requireApiRole(request, 'pharmacy', 'admin')
  // A pharmacy may read only its assigned review, never another store's prescription.
  const isReviewer =
    !!staff &&
    (staff.role === 'admin' ||
      (staff.role === 'pharmacy' && !!staff.pharmacyId && prescription.assignedPharmacyId === staff.pharmacyId))
  if (!isOwner && !isReviewer) {
    return new Response('Forbidden', { status: 403 })
  }

  let bytes: Uint8Array
  let storedContentType: string | null = null
  try {
    const url = prescription.url
    if (url.startsWith('db:')) {
      const doc = await getPrescriptionDocument(db, id)
      if (!doc) return new Response('Not found', { status: 404 })
      bytes = Uint8Array.from(Buffer.from(doc.content, 'base64'))
      storedContentType = doc.contentType
    } else if (url.startsWith('local:')) {
      const name = url.slice('local:'.length).replace(/[^a-zA-Z0-9.-]/g, '')
      const buf = await readFile(join(process.cwd(), 'var', 'prescriptions', name))
      bytes = new Uint8Array(buf)
    } else if (process.env.BLOB_READ_WRITE_TOKEN) {
      // @ts-ignore - optional dependency at runtime
      const { get } = await import('@vercel/blob')
      const result = await get(url, { access: 'private' })
      if (!result) return new Response('Not found', { status: 404 })
      bytes = new Uint8Array(await new Response(result.stream).arrayBuffer())
    } else {
      return new Response('Not found', { status: 404 })
    }
  } catch {
    return new Response('Not found', { status: 404 })
  }

  const ext = (prescription.fileName.split('.').pop() ?? '').toLowerCase()
  const contentType = storedContentType ?? CONTENT_TYPES[ext] ?? 'application/octet-stream'
  await logAudit(db, {
    actorEmail: callerEmail,
    actorRole: role ?? null,
    action: 'prescriptionDocumentAccessed',
    entityType: 'prescription',
    entityId: id,
  })

  return new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${prescription.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}

