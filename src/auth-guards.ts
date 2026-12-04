import { redirect } from 'next/navigation'
import { auth } from './auth'
import { claimsFromRequest } from './auth-mobile'
import { getDb } from './db/client'
import { getStaffRole } from './db/staff'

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

// Tokens may outlive a demotion or removal; privileged checks must use live staff data.
async function liveStaffIdentity(email: string | null | undefined, role: Role) {
  if (!email || !isStaffRole(role)) return null
  try {
    const staff = await getStaffRole(await getDb(), email)
    if (!staff || staff.role !== role) return null
    return {
      role,
      email: staff.email,
      pharmacyId: staff.pharmacyId ?? null,
      riderId: staff.riderId ?? null,
    }
  } catch {
    return null
  }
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
  if (isStaffRole(role)) {
    const live = await liveStaffIdentity(session.user.email, role)
    if (!live) throw new Error('Forbidden')
    // Use live IDs, not stale JWT claims, for tenant scoping in Server Actions.
    return { session, role, identity: live }
  }
  return { session, role, identity: null }
}

export async function requireApiRole(request: Request, ...roles: Role[]) {
  const session = await auth().catch(() => null)
  const sessionRole = session?.user?.role
  if (isRole(sessionRole) && roles.includes(sessionRole)) {
    if (isStaffRole(sessionRole)) {
      const live = await liveStaffIdentity(session?.user?.email, sessionRole)
      if (live) return live
    } else {
      return {
        role: sessionRole,
        email: session?.user?.email ?? null,
        pharmacyId: null,
        riderId: null,
      }
    }
  }

  const claims = await claimsFromRequest(request).catch(() => null)
  if (claims && isRole(claims.role) && roles.includes(claims.role)) {
    if (isStaffRole(claims.role)) {
      const live = await liveStaffIdentity(claims.email, claims.role)
      if (live) return live
    } else {
      return {
        role: claims.role,
        email: claims.email ?? null,
        pharmacyId: null,
        riderId: null,
      }
    }
  }
  return null
}
