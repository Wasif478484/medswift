import AuthFlow from './AuthFlow'
import { emailEnabled, googleEnabled } from '../../src/auth'

export const dynamic = 'force-dynamic'

export default function SignInPage() {
  return <AuthFlow mode="sign-in" googleEnabled={googleEnabled()} emailEnabled={emailEnabled()} />
}
