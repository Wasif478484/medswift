import { and, eq } from 'drizzle-orm'
import { parseStockCsv } from '../../../../../app/pharmacy/actions'
import { requireApiRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'
import { getDb } from '../../../../../src/db/client'
import { medicines, stockEntries } from '../../../../../src/db/schema'

const MAX_ROWS = 500
const REQUIRED = ['medicineid', 'qty', 'price', 'expirydate']

interface PreviewRow {
  line: number
  medicineId: string
  qty: number
  price: number
  expiryDate: string | null
  valid: boolean
  error: string
}

function isoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

export async function POST(request: Request) {
  const identity = await requireApiRole(request, 'pharmacy')
  if (!identity?.pharmacyId) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  let csv = ''
  let dryRun = false
  const contentType = request.headers.get('content-type') ?? ''
  if (contentType.includes('multipart/form-data')) {
    try {
      const form = await request.formData()
      const file = form.get('file')
      if (!(file instanceof File)) return Response.json({ error: 'Expected a CSV file' }, { status: 400 })
      csv = await file.text()
      dryRun = form.get('dryRun') === 'true'
    } catch {
      return Response.json({ error: 'Malformed upload' }, { status: 400 })
    }
  } else {
    try {
      const body = await request.json()
      csv = String(body?.csv ?? '')
      dryRun = Boolean(body?.dryRun)
    } catch {
      return Response.json({ error: 'Malformed JSON' }, { status: 400 })
    }
  }
  if (!csv.trim()) return Response.json({ error: 'CSV is empty' }, { status: 400 })

  const grid = await parseStockCsv(csv)
  const header = (grid[0] ?? []).map((cell) => cell.trim().toLowerCase())
  const missing = REQUIRED.filter((column) => !header.includes(column))
  if (missing.length) {
    return Response.json({ error: `Missing columns: ${missing.join(', ')}` }, { status: 400 })
  }
  const dataRows = grid.slice(1)
  if (dataRows.length > MAX_ROWS) {
    return Response.json({ error: `Maximum ${MAX_ROWS} rows allowed` }, { status: 400 })
  }

  const db = await getDb()
  const [known, stocked] = await Promise.all([
    db.select({ id: medicines.id }).from(medicines).then((rows) => new Set(rows.map((r) => r.id))),
    db
      .select({ medicineId: stockEntries.medicineId })
      .from(stockEntries)
      .where(eq(stockEntries.pharmacyId, identity.pharmacyId))
      .then((rows) => new Set(rows.map((r) => r.medicineId))),
  ])
  const column = (name: string) => header.indexOf(name)
  const rows: PreviewRow[] = dataRows.map((cells, index) => {
    const medicineId = (cells[column('medicineid')] ?? '').trim()
    const qty = Number((cells[column('qty')] ?? '').trim())
    const price = Number((cells[column('price')] ?? '').trim())
    const expiryDate = (cells[column('expirydate')] ?? '').trim()
    let error = ''
    if (!medicineId || !known.has(medicineId) || !stocked.has(medicineId)) {
      error = 'Medicine not stocked at this pharmacy'
    } else if (!Number.isInteger(qty) || qty < 0) error = 'Invalid qty'
    else if (!Number.isInteger(price) || price < 0) error = 'Invalid price'
    else if (expiryDate && !isoDate(expiryDate)) error = 'Invalid expiryDate (YYYY-MM-DD or blank)'
    return {
      line: index + 2,
      medicineId,
      qty: Number.isFinite(qty) ? qty : 0,
      price: Number.isFinite(price) ? price : 0,
      expiryDate: expiryDate || null,
      valid: !error,
      error,
    }
  })
  const validCount = rows.filter((row) => row.valid).length
  const errorCount = rows.length - validCount
  const preview = { rows, validCount, errorCount }

  if (dryRun) return Response.json(preview)
  if (errorCount > 0 || rows.length === 0) {
    return Response.json({ error: 'Fix the highlighted rows before importing', ...preview }, { status: 400 })
  }

  await db.transaction(async (tx) => {
    for (const row of rows) {
      await tx
        .update(stockEntries)
        .set({
          qty: row.qty,
          price: row.price,
          ...(row.expiryDate
            ? {
                expiryDate: new Date(`${row.expiryDate}T00:00:00Z`),
                expiry: row.expiryDate,
              }
            : {}),
        })
        .where(
          and(
            eq(stockEntries.pharmacyId, identity.pharmacyId!),
            eq(stockEntries.medicineId, row.medicineId),
          ),
        )
    }
  })
  await logAudit(db, {
    actorEmail: identity.email,
    actorRole: 'pharmacy',
    action: 'stockImported',
    entityType: 'pharmacy',
    entityId: identity.pharmacyId,
    metadata: { rows: validCount },
  })
  return Response.json({ applied: validCount })
}
