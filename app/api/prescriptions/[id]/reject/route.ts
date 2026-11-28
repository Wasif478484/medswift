import { getDb } from '../../../../../src/db/client'
import { setPrescriptionStatus } from '../../../../../src/db/prescriptions'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await setPrescriptionStatus(await getDb(), id, 'rejected')
  return Response.json({ ok: true })
}
