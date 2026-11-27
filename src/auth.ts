import NextAuth from 'next-auth'
import type { DefaultSession } from 'next-auth'
import { DrizzleAdapter } from '@auth/drizzle-adapter'
import Resend from 'next-auth/providers/resend'
import { getDb } from './db/client'
import { getStaffRole } from './db/staff'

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

export const { handlers, auth, signIn, signOut } = NextAuth(async () => {
  const db = await getDb()
  return {
    adapter: DrizzleAdapter(db),
    trustHost: true,
    session: { strategy: 'jwt' },
    providers: [process.env.RESEND_API_KEY ? prodProvider : devProvider],
    callbacks: {
      async signIn({ user }) {
        return !!(await getStaffRole(db, user.email))
      },
      async jwt({ token, user }) {
        if (user?.email) {
          const staff = await getStaffRole(db, user.email)
          ;(token as any).role = staff?.role ?? null
          ;(token as any).pharmacyId = staff?.pharmacyId ?? null
          ;(token as any).riderId = staff?.riderId ?? null
        }
        return token
      },
      async session({ session, token }) {
        session.user.role = (token as any).role ?? null
        session.user.pharmacyId = (token as any).pharmacyId ?? null
        session.user.riderId = (token as any).riderId ?? null
        return session
      },
    },
  }
})
