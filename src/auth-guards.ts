import { redirect } from 'next/navigation'
import { auth } from './auth'
import { claimsFromRequest } from './auth-mobile'

export type Role = 'customer' | 'pharmacy' | 'rider' | 'admin'

export async function requireRole(...roles: Role[]) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  const role = session.user.role as Role | null
  if (!role || !roles.includes(role)) redirect('/')
  return { session, role }
}

export async function assertRole(...roles: Role[]) {
  const session = await auth()
  const role = session?.user?.role as Role | null
  if (!role || !roles.includes(role) || !session) throw new Error('Forbidden')
  return { session, role }
}

export async function requireApiRole(request: Request, ...roles: Role[]) {
  const session = await auth()
  const role = session?.user?.role as Role | null
  const email = session?.user?.email ?? null
  const pharmacyId = session?.user?.pharmacyId ?? null
  const riderId = session?.user?.riderId ?? null

  if (role && roles.includes(role)) return { role, email, pharmacyId, riderId }

  const claims = await claimsFromRequest(request)
  if (claims && roles.includes(claims.role as Role)) {
    return {
      role: claims.role as Role,
      email: claims.email,
      pharmacyId: claims.pharmacyId ?? null,
      riderId: claims.riderId ?? null,
    }
  }
  return null
}
