import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { getDb } from '../../../src/db/client'
import { createPrescription } from '../../../src/db/prescriptions'

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])

export async function POST(request: Request) {
  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) {
    return Response.json({ error: 'Missing file' }, { status: 400 })
  }
  if (!ALLOWED.has(file.type)) {
    return Response.json({ error: 'Unsupported file type' }, { status: 400 })
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: 'File too large' }, { status: 400 })
  }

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
    const buffer = Buffer.from(await file.arrayBuffer())
    await writeFile(join(dir, fileName), buffer)
    url = `/uploads/${fileName}`
  }

  const record = await createPrescription(await getDb(), id, file.name, url)
  return Response.json(record)
}
