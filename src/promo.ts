export interface PromoRule {
  discountType: string
  discountValue: number
  maxDiscount: number | null
  minOrder: number | null
  active: boolean
  expiresAt: Date | null
}

export function calculatePromoDiscount(
  promo: PromoRule,
  subtotal: number,
  now = new Date(),
): { ok: true; discount: number } | { ok: false; error: string } {
  if (!promo.active) return { ok: false, error: 'Promo code is no longer active' }
  if (promo.expiresAt && promo.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, error: 'Promo code has expired' }
  }
  if (promo.minOrder !== null && subtotal < promo.minOrder) {
    return { ok: false, error: `Minimum order of Rs ${promo.minOrder} required` }
  }
  const raw =
    promo.discountType === 'percent'
      ? Math.floor((subtotal * promo.discountValue) / 100)
      : promo.discountValue
  const capped = promo.maxDiscount !== null ? Math.min(raw, promo.maxDiscount) : raw
  return { ok: true, discount: Math.max(0, Math.min(capped, subtotal)) }
}
