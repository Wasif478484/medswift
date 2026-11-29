import { redirect } from 'next/navigation'
import { auth } from './auth'
import { claimsFromRequest } from './auth-mobile'

export type Role = 'customer' | 'pharmacy' | 'rider' | 'admin'
export type StaffRole = 'pharmacy' | 'rider' | 'admin'

export const ROLES = ['customer', 'pharmacy', 'rider', 'admin'] as const satisfies readonly Role[]
export const STAFF_ROLES = ['pharmacy', 'rider', 'admin'] as const satisfies readonly StaffRole[]

export function isRole(v: unknown): v is Role {
  return typeof v === 'string' && (ROLES as readonly string[]).includes(v)
}

export function isStaffRole(v: unknown): v is StaffRole {
  return typeof v === 'string' && (STAFF_ROLES as readonly string[]).includes(v)
}

export async function requireRole(...roles: Role[]) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  const role = session.user.role
  if (!isRole(role) || !roles.includes(role)) redirect('/')
  return { session, role }
}

export async function assertRole(...roles: Role[]) {
  const session = await auth()
  const role = session?.user?.role
  if (!session || !isRole(role) || !roles.includes(role)) throw new Error('Forbidden')
  return { session, role }
}

export async function requireApiRole(request: Request, ...roles: Role[]) {
  const session = await auth().catch(() => null)
  const sessionRole = session?.user?.role
  if (isRole(sessionRole) && roles.includes(sessionRole)) {
    return {
      role: sessionRole,
      email: session?.user?.email ?? null,
      pharmacyId: session?.user?.pharmacyId ?? null,
      riderId: session?.user?.riderId ?? null,
    }
  }

  const claims = await claimsFromRequest(request).catch(() => null)
  if (claims && isRole(claims.role) && roles.includes(claims.role)) {
    return {
      role: claims.role,
      email: claims.email ?? null,
      pharmacyId: claims.pharmacyId ?? null,
      riderId: claims.riderId ?? null,
    }
  }
  return null
}
