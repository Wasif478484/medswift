import { jwtVerify, SignJWT, type JWTPayload } from 'jose'

const secret = () => new TextEncoder().encode(process.env.AUTH_SECRET ?? 'dev-secret-change-me')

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
    .setExpirationTime('7d')
    .sign(secret())
}

export async function verifyMobileToken(token: string): Promise<MobileClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret())
    return payload as unknown as MobileClaims
  } catch {
    return null
  }
}

export async function claimsFromRequest(request: Request): Promise<MobileClaims | null> {
  const header = request.headers.get('authorization')
  if (!header?.startsWith('Bearer ')) return null
  return verifyMobileToken(header.slice(7))
}
