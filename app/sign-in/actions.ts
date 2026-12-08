'use server'

import { cookies } from 'next/headers'
import { AUTH_INTENT_COOKIE, isAuthIntent } from '../../src/auth-intent'

export async function setAuthIntent(role: string) {
  if (!isAuthIntent(role)) throw new Error('Invalid role')
  const store = await cookies()
  store.set(AUTH_INTENT_COOKIE, role, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 10 * 60,
  })
}

export async function clearAuthIntent() {
  const store = await cookies()
  store.delete(AUTH_INTENT_COOKIE)
}
