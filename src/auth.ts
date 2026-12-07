import NextAuth from 'next-auth'
import type { DefaultSession } from 'next-auth'
import { DrizzleAdapter } from '@auth/drizzle-adapter'
import Resend from 'next-auth/providers/resend'
import Credentials from 'next-auth/providers/credentials'
import { getDb } from './db/client'
import { getStaffRole } from './db/staff'
import { ensureCustomer } from './db/customers'
import { isRole } from './auth-guards'
import { DEMO_EMAILS, isDemoMode } from './demo'

declare module 'next-auth' {
  interface Session {
    user: DefaultSession['user'] & {
      role?: string | null
      pharmacyId?: string | null
      riderId?: string | null
    }
  }
}

const devProvider = Resend({
  apiKey: 'dev',
  from: 'dev@medswift.local',
  sendVerificationRequest: async ({ url }) => {
    console.log(`[MedSwift] magic link: ${url}`)
  },
})

const prodProvider = Resend({
  apiKey: process.env.RESEND_API_KEY ?? '',
  from: process.env.EMAIL_FROM ?? 'noreply@medswift.local',
})

// In production, never fall back to console-printed magic links: that would let anyone
// with log access sign in as any staff email. Keep sign-in visibly unavailable instead.
const unavailableProvider = Credentials({
  credentials: {},
  authorize: async () => null,
})



// Public demo: one-click role selection. Only these known addresses are accepted;
// staff roles still come from the allowlist table, not from the button.
const demoProvider = Credentials({
  id: 'demo',
  name: 'Demo sign-in',
  credentials: { email: { label: 'Email', type: 'email' } },
  authorize: async (credentials) => {
    const email = String(credentials.email ?? '').trim().toLowerCase()
    if (!(Object.values(DEMO_EMAILS) as readonly string[]).includes(email)) return null
    return { id: email, email, name: email.split('@')[0] }
  },
})

export const { handlers, auth, signIn, signOut } = NextAuth(async () => {
  const db = await getDb()
  return {
    adapter: DrizzleAdapter(db),
    trustHost: process.env.AUTH_TRUST_HOST === 'true' || !!process.env.VERCEL || process.env.NODE_ENV !== 'production',
    session: { strategy: 'jwt', maxAge: 12 * 60 * 60 },
    providers: [
      isDemoMode()
        ? demoProvider
        : process.env.RESEND_API_KEY
          ? prodProvider
          : process.env.NODE_ENV === 'production'
            ? unavailableProvider
            : devProvider,
    ],
    callbacks: {
      async signIn({ user }) {
        if (!user.email) return false
        const staff = await getStaffRole(db, user.email)
        if (staff) return true
        // Magic-link sign-in verifies email ownership, so any email becomes a customer.
        await ensureCustomer(db, user.email, user.name)
        return true
      },
      async jwt({ token, user }) {
        if (user?.email) {
          const staff = await getStaffRole(db, user.email)
          if (staff) {
            // Only ever emit known roles; unknown staff roles fall back to customer.
            ;(token as any).role = isRole(staff.role) ? staff.role : 'customer'
            ;(token as any).pharmacyId = staff.pharmacyId ?? null
            ;(token as any).riderId = staff.riderId ?? null
          } else {
            await ensureCustomer(db, user.email, user.name)
            ;(token as any).role = 'customer'
            ;(token as any).pharmacyId = null
            ;(token as any).riderId = null
          }
        }
        return token
      },
      async session({ session, token }) {
        const role = (token as any).role
        session.user.role = isRole(role) ? role : null
        session.user.pharmacyId = (token as any).pharmacyId ?? null
        session.user.riderId = (token as any).riderId ?? null
        return session
      },
    },
  }
})
