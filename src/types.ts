import type { Category } from './data'

export type Screen =
  | 'home'
  | 'search'
  | 'track'
  | 'pharmacy'
  | 'rider'
  | 'admin'
  | 'system'

export interface SearchParams {
  query?: string
  category?: Category | null
  pharmacyId?: string | null
}

export interface CartLine {
  medicineId: string
  pharmacyId: string
  qty: number
}

export interface ToastMessage {
  id: number
  message: string
  tone: 'ok' | 'warn'
}
