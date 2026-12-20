import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { auth } from '../../../src/auth'
import { claimsFromRequest } from '../../../src/auth-mobile'
import { getDb } from '../../../src/db/client'
import {
  createPrescription,
  listCustomerPrescriptions,
  savePrescriptionDocument,
} from '../../../src/db/prescriptions'
import { logAudit } from '../../../src/db/audit'
import { safeStorageName, sniffFileType } from '../../../src/db/security'
import { rateLimitResponse } from '../../../src/rate-limit'

const MAX_BYTES = 10 * 1024 * 1024
const PRIVATE_DIR = join(process.cwd(), 'var', 'prescriptions')

async function customerEmail(request: Request) {
  const session = await auth().catch(() => null)
  if (session?.user?.email) return session.user.email
  const claims = await claimsFromRequest(request).catch(() => null)
  return claims?.email ?? null
}

export async function GET(request: Request) {
  const limited = rateLimitResponse(request, { key: 'prescriptions-read', limit: 120, windowMs: 60_000 })
  if (limited) return limited
  const email = await customerEmail(request)
  if (!email) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  return Response.json(await listCustomerPrescriptions(await getDb(), email))
}

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, { key: 'prescriptions-write', limit: 60, windowMs: 60_000 })
  if (limited) return limited
  const caller = await customerEmail(request)

  const declaredLength = Number(request.headers.get('content-length') ?? '0')
  if (declaredLength > MAX_BYTES + 1024 * 1024) {
    return Response.json({ error: 'File too large' }, { status: 400 })
  }

  const form = await request.formData().catch(() => null)
  const file = form?.get('file')
  if (!form || !(file instanceof File)) return Response.json({ error: 'Missing file' }, { status: 400 })
  if (file.size > MAX_BYTES) return Response.json({ error: 'File too large' }, { status: 400 })
  if (file.size === 0) return Response.json({ error: 'Empty file' }, { status: 400 })

  // Validate real bytes, not client-supplied MIME/extension; prevent stored XSS.
  const bytes = new Uint8Array(await file.arrayBuffer())
  const detected = sniffFileType(bytes)
  if (!detected) return Response.json({ error: 'Unsupported or mismatched file type' }, { status: 400 })

  const db = await getDb()
  const id = randomUUID()
  const storageName = safeStorageName(id, detected)

  const demoMode = process.env.DEMO_MODE === '1'
  let url = ''
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    // @ts-ignore - optional dependency at runtime
    const { put } = await import('@vercel/blob')
    const blob = await put(storageName, Buffer.from(bytes), { access: 'private', contentType: detected })
    url = blob.url
  } else if (demoMode) {
    // Public demo: store the private bytes in Postgres, not on disk or in a public URL.
    url = `db:${id}`
  } else if (process.env.NODE_ENV === 'production') {
    // Never fall back to a public directory in production; nothing is persisted.
    return Response.json({ error: 'Private prescription storage is not configured' }, { status: 503 })
  } else {
    // Local development only: private, non-public directory; served via /api/prescriptions/[id]/file.
    await mkdir(PRIVATE_DIR, { recursive: true })
    await writeFile(join(PRIVATE_DIR, storageName), bytes)
    url = `local:${storageName}`
  }

  // Store only a safe display name; never trust the client filename for serving.
  const displayName = `${id}.${storageName.split('.').pop()}`
  const record = await createPrescription(db, id, displayName, url, caller)
  if (demoMode) {
    await savePrescriptionDocument(db, id, Buffer.from(bytes).toString('base64'), detected)
  }
  await logAudit(db, {
    actorEmail: caller,
    action: 'prescriptionUploaded',
    entityType: 'prescription',
    entityId: id,
    metadata: { type: detected },
  })
  return Response.json(record)
}
