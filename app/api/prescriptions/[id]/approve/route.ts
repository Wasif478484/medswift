import { getDb } from '../../../../../src/db/client'
import { setPrescriptionStatus } from '../../../../../src/db/prescriptions'
import { requireApiRole } from '../../../../../src/auth-guards'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await requireApiRole(request, 'pharmacy', 'admin')) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  // Preserve semantics: omitted field = leave alone, explicit null = clear, value = set.
  const notes = body.notes === undefined ? undefined : (body.notes ?? null)
  const alternatives = body.alternatives === undefined ? undefined : (body.alternatives ?? null)
  const orderId = body.orderId === undefined ? undefined : (body.orderId ?? null)
  await setPrescriptionStatus(await getDb(), id, 'approved', notes, alternatives, orderId)
  return Response.json({ ok: true })
}
