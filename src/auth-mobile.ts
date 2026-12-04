import { jwtVerify, SignJWT, type JWTPayload } from 'jose'
import { isRole } from './auth-guards'

const secret = () => {
  const value = process.env.AUTH_SECRET
  if (!value) throw new Error('AUTH_SECRET is not configured')
  return new TextEncoder().encode(value)
}

export interface MobileClaims {
  email: string
  role: string
  pharmacyId?: string | null
  riderId?: string | null
}

export async function signMobileToken(claims: MobileClaims) {
  return new SignJWT({ ...claims } as JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(secret())
}

function nullableString(v: unknown): v is string | null | undefined {
  return v === null || v === undefined || typeof v === 'string'
}

export async function verifyMobileToken(token: string): Promise<MobileClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret())
    if (!payload || typeof payload !== 'object') return null
    const { email, role, pharmacyId, riderId } = payload as Record<string, unknown>
    if (typeof email !== 'string' || !isRole(role)) return null
    if (!nullableString(pharmacyId) || !nullableString(riderId)) return null
    return { email, role, pharmacyId: pharmacyId ?? null, riderId: riderId ?? null }
  } catch {
    return null
  }
}

export async function claimsFromRequest(request: Request): Promise<MobileClaims | null> {
  const header = request.headers.get('authorization')
  if (!header?.startsWith('Bearer ')) return null
  return verifyMobileToken(header.slice(7))
}
