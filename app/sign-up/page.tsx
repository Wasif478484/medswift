import AuthFlow from '../sign-in/AuthFlow'
import { emailEnabled, googleEnabled } from '../../src/auth'

export const dynamic = 'force-dynamic'

export default function SignUpPage() {
  return <AuthFlow mode="sign-up" googleEnabled={googleEnabled()} emailEnabled={emailEnabled()} />
}
