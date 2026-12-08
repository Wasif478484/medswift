import { eq } from 'drizzle-orm'
import { requireApiRole } from '../../../../src/auth-guards'
import { getDb } from '../../../../src/db/client'
import { getPrivateFile } from '../../../../src/db/files'
import { verifications } from '../../../../src/db/schema'
import { logAudit } from '../../../../src/db/audit'

const CONTENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export async function GET(request: Request) {
  const identity = await requireApiRole(request, 'admin')
  if (!identity) return new Response('Forbidden', { status: 403 })

  const id = new URL(request.url).searchParams.get('id')?.trim()
  if (!id) return new Response('Bad request', { status: 400 })

  const db = await getDb()
  const verification = await db
    .select()
    .from(verifications)
    .where(eq(verifications.id, id))
    .then((rows) => rows[0])
  if (!verification?.documentUrl) return new Response('Not found', { status: 404 })

  let bytes: Uint8Array
  try {
    bytes = await getPrivateFile(verification.documentUrl)
  } catch {
    return new Response('Not found', { status: 404 })
  }

  const cleanReference = verification.documentUrl.split(/[?#]/)[0]
  const ext = cleanReference.includes('.') ? cleanReference.split('.').pop()!.toLowerCase() : ''
  const contentType = CONTENT_TYPES[ext] ?? 'application/octet-stream'

  await logAudit(db, {
    actorEmail: identity.email,
    actorRole: 'admin',
    action: 'verificationDocumentAccessed',
    entityType: 'verification',
    entityId: id,
  })

  return new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="licence-${id.replace(/[^a-zA-Z0-9._-]/g, '_')}.${ext || 'bin'}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
