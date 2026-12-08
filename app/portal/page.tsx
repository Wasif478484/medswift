import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { auth } from '../../src/auth'
import { AUTH_INTENT_COOKIE } from '../../src/auth-intent'

export const dynamic = 'force-dynamic'

// Single post-login router: role from the session, onboarding intent from a short-lived cookie.
export default async function PortalPage() {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const intent = (await cookies()).get(AUTH_INTENT_COOKIE)?.value
  const role = session.user.role

  if (role === 'admin') redirect('/admin')
  if (role === 'pharmacy') redirect('/pharmacy')
  if (role === 'rider') redirect('/rider')
  if (intent === 'pharmacy') redirect('/onboarding/pharmacy')
  if (intent === 'rider') redirect('/onboarding/rider')
  redirect('/account')
}
