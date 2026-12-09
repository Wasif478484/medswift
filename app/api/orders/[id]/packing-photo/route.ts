import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { auth } from '../../../../../src/auth'
import { claimsFromRequest } from '../../../../../src/auth-mobile'
import { requireApiRole } from '../../../../../src/auth-guards'
import { getDb } from '../../../../../src/db/client'
import { getOrderRecord } from '../../../../../src/db/order-access'
import { logAudit } from '../../../../../src/db/audit'
import { getPrivateFile, putPrivateFile } from '../../../../../src/db/files'
import { orders } from '../../../../../src/db/schema'

const MAX_BYTES = 10 * 1024 * 1024

const TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
} as const

// Trust the bytes, not the declared MIME type.
function sniff(bytes: Uint8Array): { ext: keyof typeof TYPES; contentType: string } | null {
  const is = (offset: number, text: string) =>
    [...text].every((ch, i) => bytes[offset + i] === ch.charCodeAt(0))
  if (is(0, '%PDF-')) return { ext: 'pdf', contentType: TYPES.pdf }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', contentType: TYPES.jpg }
  }
  if (is(0, '\x89PNG\r\n\x1a\n')) return { ext: 'png', contentType: TYPES.png }
  if (is(0, 'RIFF') && is(8, 'WEBP')) return { ext: 'webp', contentType: TYPES.webp }
  return null
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const identity = await requireApiRole(request, 'pharmacy')
  if (!identity?.pharmacyId) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const db = await getDb()
  const record = await getOrderRecord(db, id)
  if (!record) return Response.json({ error: 'Not found' }, { status: 404 })
  if (record.pharmacyId !== identity.pharmacyId) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return Response.json({ error: 'Expected a file upload' }, { status: 400 })
  }
  const file = form.get('photo')
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_BYTES) {
    return Response.json({ error: 'Invalid file — JPG, PNG, WebP or PDF under 10 MB' }, { status: 400 })
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const kind = sniff(bytes)
  if (!kind) return Response.json({ error: 'Unsupported file type' }, { status: 400 })

  const url = await putPrivateFile(
    `packing-${record.id}-${randomUUID()}.${kind.ext}`,
    bytes,
    kind.contentType,
  )
  await logAudit(db, {
    actorEmail: identity.email,
    actorRole: 'pharmacy',
    action: 'packingPhotoUploaded',
    entityType: 'order',
    entityId: String(record.id),
  })
  return Response.json({ url })
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await getDb()
  const record = await getOrderRecord(db, id)
  if (!record) return new Response('Not found', { status: 404 })
  const [row] = await db
    .select({ packingPhotoUrl: orders.packingPhotoUrl })
    .from(orders)
    .where(eq(orders.id, record.id))
  if (!row?.packingPhotoUrl) return new Response('Not found', { status: 404 })

  const session = await auth().catch(() => null)
  const claims = await claimsFromRequest(request).catch(() => null)
  const callerEmail = session?.user?.email ?? claims?.email ?? null
  const role = session?.user?.role ?? claims?.role ?? null
  const token = new URL(request.url).searchParams.get('token')
  const staff = await requireApiRole(request, 'pharmacy', 'admin')
  const isReviewer =
    !!staff &&
    (staff.role === 'admin' ||
      (staff.role === 'pharmacy' && !!staff.pharmacyId && staff.pharmacyId === record.pharmacyId))
  const isOwner =
    (!!callerEmail && record.customerEmail === callerEmail) ||
    (!!token && record.trackToken === token)
  if (!isOwner && !isReviewer) return new Response('Forbidden', { status: 403 })

  let bytes: Uint8Array
  try {
    bytes = await getPrivateFile(row.packingPhotoUrl)
  } catch {
    return new Response('Not found', { status: 404 })
  }
  const kind = sniff(bytes)
  await logAudit(db, {
    actorEmail: callerEmail,
    actorRole: role ?? null,
    action: 'packingPhotoAccessed',
    entityType: 'order',
    entityId: String(record.id),
  })
  return new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': kind?.contentType ?? 'application/octet-stream',
      'Content-Disposition': `attachment; filename="packing-photo-${record.id}.${kind?.ext ?? 'bin'}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
