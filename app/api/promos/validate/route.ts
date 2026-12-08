import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '../../../../src/db/client'
import { promoCodes } from '../../../../src/db/schema'
import { calculatePromoDiscount } from '../../../../src/promo'

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : ''
  const subtotal = Number(body?.subtotal ?? 0)
  if (!code || !Number.isFinite(subtotal) || subtotal < 0) {
    return NextResponse.json({ valid: false, error: 'Enter a valid promo code' }, { status: 400 })
  }

  const db = await getDb()
  const promo = await db
    .select()
    .from(promoCodes)
    .where(eq(promoCodes.code, code))
    .then((rows) => rows[0])

  if (!promo) {
    return NextResponse.json({ valid: false, error: 'Promo code not found' }, { status: 404 })
  }

  const result = calculatePromoDiscount(promo, subtotal)
  if (!result.ok) {
    return NextResponse.json({ valid: false, error: result.error }, { status: 400 })
  }

  return NextResponse.json({
    valid: true,
    code: promo.code,
    discount: result.discount,
  })
}
