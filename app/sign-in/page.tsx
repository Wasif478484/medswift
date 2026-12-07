import SignInView from './SignInView'
import { isDemoMode } from '../../src/demo'

export const dynamic = 'force-dynamic'

export default function SignInPage() {
  return <SignInView demo={isDemoMode()} />
}
