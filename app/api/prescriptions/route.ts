import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { auth } from '../../../src/auth'
import { claimsFromRequest } from '../../../src/auth-mobile'
import { getDb } from '../../../src/db/client'
import { createPrescription, listCustomerPrescriptions } from '../../../src/db/prescriptions'

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])

async function customerEmail(request: Request) {
  const session = await auth()
  if (session?.user?.email) return session.user.email
  const claims = await claimsFromRequest(request)
  return claims?.email ?? null
}

export async function GET(request: Request) {
  const email = await customerEmail(request)
  if (!email) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  return Response.json(await listCustomerPrescriptions(await getDb(), email))
}

export async function POST(request: Request) {
  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) return Response.json({ error: 'Missing file' }, { status: 400 })
  if (!ALLOWED.has(file.type)) return Response.json({ error: 'Unsupported file type' }, { status: 400 })
  if (file.size > MAX_BYTES) return Response.json({ error: 'File too large' }, { status: 400 })

  const id = randomUUID()
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const fileName = `${id}-${safeName}`

  let url = ''
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    // @ts-ignore - optional dependency
    const { put } = await import('@vercel/blob')
    const blob = await put(fileName, file, { access: 'private' })
    url = blob.url
  } else {
    const dir = join(process.cwd(), 'public', 'uploads')
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, fileName), Buffer.from(await file.arrayBuffer()))
    url = `/uploads/${fileName}`
  }

  const record = await createPrescription(await getDb(), id, file.name, url, await customerEmail(request))
  return Response.json(record)
}
