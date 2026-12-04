'use client'

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { deliveryFee, freeDeliveryOver } from '../src/data'
import type { Offer, AreaId } from '../src/data'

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
}

interface CartValue {
  items: CartItem[]
  add: (offer: Offer, qty?: number, prescriptionId?: string | null) => string | null
  updateQty: (medicineId: string, qty: number) => void
  remove: (medicineId: string) => void
  clear: () => void
  count: number
  subtotal: number
  fee: number
  total: number
  pharmacyId: string | null
  pharmacyName: string | null
  area: AreaId
  setArea: (area: AreaId) => void
}

const CartContext = createContext<CartValue>({
  items: [], add: () => null, updateQty: () => {}, remove: () => {}, clear: () => {},
  count: 0, subtotal: 0, fee: 0, total: 0, pharmacyId: null, pharmacyName: null, area: 'gulshan', setArea: () => {},
})

const KEY = 'medswift-cart'

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [area, setArea] = useState<AreaId>('gulshan')

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(KEY)
      if (stored) setItems(JSON.parse(stored))
    } catch { /* ignore corrupt cart */ }
  }, [])

  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* ignore */ }
  }, [items, area])

  const value = useMemo<CartValue>(() => {
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0)
    const fee = subtotal >= freeDeliveryOver ? 0 : deliveryFee
    return {
      items,
      add: (offer, qty = 1, prescriptionId) => {
        if (items.length && items[0].pharmacyId !== offer.pharmacy.id) {
          return 'Your basket is for one pharmacy. Clear it before adding from another store.'
        }
        const existing = items.find((i) => i.medicineId === offer.medicine.id)
        if (existing) {
          // keep existing prescriptionId, else apply the passed one
          setItems(items.map((i) => i.medicineId === offer.medicine.id
            ? { ...i, qty: Math.min(offer.qty, i.qty + qty), maxQty: offer.qty, prescriptionId: i.prescriptionId ?? prescriptionId ?? null }
            : i))
        } else {
          setItems([...items, {
            medicineId: offer.medicine.id,
            pharmacyId: offer.pharmacy.id,
            pharmacyName: offer.pharmacy.name,
            name: offer.medicine.name,
            price: offer.price,
            qty: Math.min(qty, offer.qty),
            rx: offer.medicine.rx,
            maxQty: offer.qty,
            prescriptionId: prescriptionId ?? null,
          }])
        }
        return null
      },
      updateQty: (medicineId, qty) => setItems(items.map((i) => i.medicineId === medicineId ? { ...i, qty: Math.max(1, Math.min(i.maxQty ?? qty, qty)) } : i)),
      remove: (medicineId) => setItems(items.filter((i) => i.medicineId !== medicineId)),
      clear: () => setItems([]),
      count: items.reduce((sum, i) => sum + i.qty, 0),
      subtotal,
      fee,
      total: subtotal + fee,
      area,
      setArea,
      pharmacyId: items[0]?.pharmacyId ?? null,
      pharmacyName: items[0]?.pharmacyName ?? null,
    }
  }, [items, area])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  return useContext(CartContext)
}



