import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const PRIVATE_DIR = join(process.cwd(), 'var', 'private')

// Private object storage for onboarding documents. Never returns a public path.
export async function putPrivateFile(name: string, bytes: Uint8Array, contentType: string): Promise<string> {
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_')
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    // @ts-ignore - optional dependency at runtime
    const { put } = await import('@vercel/blob')
    const blob = await put(safeName, Buffer.from(bytes), { access: 'private', contentType })
    return blob.url
  }
  if (process.env.NODE_ENV === 'production') throw new Error('Private storage is not configured')
  await mkdir(PRIVATE_DIR, { recursive: true })
  await writeFile(join(PRIVATE_DIR, safeName), bytes)
  return `local:${safeName}`
}

export async function getPrivateFile(reference: string): Promise<Uint8Array> {
  if (reference.startsWith('local:')) {
    const name = reference.slice('local:'.length).replace(/[^a-zA-Z0-9._-]/g, '')
    return new Uint8Array(await readFile(join(PRIVATE_DIR, name)))
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Private storage is not configured')
  // @ts-ignore - optional dependency at runtime
  const { get } = await import('@vercel/blob')
  const result = await get(reference, { access: 'private' })
  if (!result) throw new Error('Not found')
  return new Uint8Array(await new Response(result.stream).arrayBuffer())
}
