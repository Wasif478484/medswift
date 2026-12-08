'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { AREAS, deliveryFee, freeDeliveryOver } from '../src/data'
import type { AreaId, Form, Offer, Tone } from '../src/data'

export interface CartItem {
  medicineId: string
  pharmacyId: string
  pharmacyName: string
  name: string
  price: number
  qty: number
  rx: boolean
  maxQty: number
  prescriptionId?: string | null
  brand?: string
  strength?: string
  form?: Form
  pack?: string
  tone?: Tone
}

export interface DeliveryAddress {
  addressLine: string
  area: AreaId
  lat: number | null
  lng: number | null
  recipientName?: string
  phone?: string
}

interface CartValue {
  items: CartItem[]
  add: (offer: Offer, qty?: number, prescriptionId?: string | null) => string | null
  updateQty: (medicineId: string, qty: number) => void
  remove: (medicineId: string) => void
  clear: () => void
  qtyFor: (medicineId: string, pharmacyId: string) => number
  count: number
  subtotal: number
  fee: number
  discount: number
  total: number
  promoCode: string | null
  promoError: string | null
  promoLoading: boolean
  applyPromo: (code: string) => Promise<boolean>
  clearPromo: () => void
  pharmacyId: string | null
  pharmacyName: string | null
  area: AreaId
  setArea: (area: AreaId) => void
  deliveryAddress: DeliveryAddress | null
  setDeliveryAddress: (address: DeliveryAddress | null) => void
  cartOpen: boolean
  openCart: () => void
  closeCart: () => void
}

const CartContext = createContext<CartValue>({
  items: [],
  add: () => null,
  updateQty: () => {},
  remove: () => {},
  clear: () => {},
  qtyFor: () => 0,
  count: 0,
  subtotal: 0,
  fee: 0,
  discount: 0,
  total: 0,
  promoCode: null,
  promoError: null,
  promoLoading: false,
  applyPromo: async () => false,
  clearPromo: () => {},
  pharmacyId: null,
  pharmacyName: null,
  area: 'gulshan',
  setArea: () => {},
  deliveryAddress: null,
  setDeliveryAddress: () => {},
  cartOpen: false,
  openCart: () => {},
  closeCart: () => {},
})

const CART_KEY = 'medswift-cart'
const AREA_KEY = 'medswift-area'
const DELIVERY_KEY = 'medswift-delivery-address'

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [area, setAreaState] = useState<AreaId>('gulshan')
  const [deliveryAddress, setDeliveryAddressState] = useState<DeliveryAddress | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [promoCode, setPromoCode] = useState<string | null>(null)
  const [promoDiscount, setPromoDiscount] = useState(0)
  const [promoError, setPromoError] = useState<string | null>(null)
  const [promoLoading, setPromoLoading] = useState(false)

  useEffect(() => {
    try {
      const storedCart = window.localStorage.getItem(CART_KEY)
      if (storedCart) {
        const parsed = JSON.parse(storedCart)
        if (Array.isArray(parsed)) setItems(parsed)
      }
      const storedArea = window.localStorage.getItem(AREA_KEY)
      if (storedArea && AREAS.some((a) => a.id === storedArea)) {
        setAreaState(storedArea as AreaId)
      }
      const storedDelivery = window.localStorage.getItem(DELIVERY_KEY)
      if (storedDelivery) {
        const parsed = JSON.parse(storedDelivery)
        if (parsed && typeof parsed.addressLine === 'string' && AREAS.some((a) => a.id === parsed.area)) {
          setDeliveryAddressState({
            addressLine: parsed.addressLine,
            area: parsed.area as AreaId,
            lat: typeof parsed.lat === 'number' ? parsed.lat : null,
            lng: typeof parsed.lng === 'number' ? parsed.lng : null,
            recipientName: typeof parsed.recipientName === 'string' ? parsed.recipientName : undefined,
            phone: typeof parsed.phone === 'string' ? parsed.phone : undefined,
          })
        }
      }
    } catch {
      /* ignore corrupt storage */
    } finally {
      setHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(items))
    } catch {
      /* ignore */
    }
  }, [items, hydrated])

  const setArea = useCallback((next: AreaId) => {
    setAreaState(next)
    try {
      window.localStorage.setItem(AREA_KEY, next)
    } catch {
      /* ignore */
    }
  }, [])

  const setDeliveryAddress = useCallback((next: DeliveryAddress | null) => {
    setDeliveryAddressState(next)
    try {
      if (next) window.localStorage.setItem(DELIVERY_KEY, JSON.stringify(next))
      else window.localStorage.removeItem(DELIVERY_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  const clearPromo = useCallback(() => {
    setPromoCode(null)
    setPromoDiscount(0)
    setPromoError(null)
  }, [])

  const applyPromo = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase()
      if (!code) {
        setPromoError('Enter a promo code')
        return false
      }
      const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0)
      setPromoLoading(true)
      setPromoError(null)
      try {
        const res = await fetch('/api/promos/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, subtotal }),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok || !json.valid) {
          setPromoCode(null)
          setPromoDiscount(0)
          setPromoError(json.error ?? 'Invalid promo code')
          return false
        }
        setPromoCode(json.code)
        setPromoDiscount(Number(json.discount ?? 0))
        setPromoError(null)
        return true
      } catch {
        setPromoError('Could not validate promo code')
        return false
      } finally {
        setPromoLoading(false)
      }
    },
    [items],
  )

  const value = useMemo<CartValue>(() => {
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0)
    const fee = items.length === 0 ? 0 : subtotal >= freeDeliveryOver ? 0 : deliveryFee
    const discount = Math.min(promoDiscount, subtotal)
    const total = Math.max(0, subtotal - discount + fee)

    return {
      items,
      add: (offer, qty = 1, prescriptionId) => {
        if (items.length && items[0].pharmacyId !== offer.pharmacy.id) {
          return 'Your basket is for one pharmacy. Clear it before adding from another store.'
        }
        const existing = items.find((i) => i.medicineId === offer.medicine.id)
        if (existing) {
          setItems(
            items.map((i) =>
              i.medicineId === offer.medicine.id
                ? {
                    ...i,
                    qty: Math.min(offer.qty, i.qty + qty),
                    maxQty: offer.qty,
                    prescriptionId: i.prescriptionId ?? prescriptionId ?? null,
                  }
                : i,
            ),
          )
        } else {
          setItems([
            ...items,
            {
              medicineId: offer.medicine.id,
              pharmacyId: offer.pharmacy.id,
              pharmacyName: offer.pharmacy.name,
              name: offer.medicine.name,
              price: offer.price,
              qty: Math.min(qty, offer.qty),
              rx: offer.medicine.rx,
              maxQty: offer.qty,
              prescriptionId: prescriptionId ?? null,
              brand: offer.medicine.brand,
              strength: offer.medicine.strength,
              form: offer.medicine.form,
              pack: offer.medicine.pack,
              tone: offer.medicine.tone,
            },
          ])
        }
        return null
      },
      updateQty: (medicineId, qty) => {
        if (qty <= 0) {
          setItems(items.filter((i) => i.medicineId !== medicineId))
          return
        }
        setItems(
          items.map((i) =>
            i.medicineId === medicineId
              ? { ...i, qty: Math.max(1, Math.min(i.maxQty ?? qty, qty)) }
              : i,
          ),
        )
      },
      remove: (medicineId) => setItems(items.filter((i) => i.medicineId !== medicineId)),
      clear: () => {
        setItems([])
        setPromoCode(null)
        setPromoDiscount(0)
        setPromoError(null)
      },
      qtyFor: (medicineId, pharmacyId) =>
        items.find((i) => i.medicineId === medicineId && i.pharmacyId === pharmacyId)?.qty ?? 0,
      count: items.reduce((sum, i) => sum + i.qty, 0),
      subtotal,
      fee,
      discount,
      total,
      promoCode,
      promoError,
      promoLoading,
      applyPromo,
      clearPromo,
      area,
      setArea,
      deliveryAddress,
      setDeliveryAddress,
      pharmacyId: items[0]?.pharmacyId ?? null,
      pharmacyName: items[0]?.pharmacyName ?? null,
      cartOpen,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
    }
  }, [items, area, setArea, deliveryAddress, setDeliveryAddress, promoDiscount, promoCode, promoError, promoLoading, applyPromo, clearPromo, cartOpen])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  return useContext(CartContext)
}
