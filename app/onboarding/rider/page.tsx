import { redirect } from 'next/navigation'
import { and, eq, inArray } from 'drizzle-orm'
import { auth } from '../../../src/auth'
import { getDb } from '../../../src/db/client'
import { riderApplications } from '../../../src/db/schema'
import { submitRiderOnboarding } from './actions'

export const dynamic = 'force-dynamic'

const BLOCKING_STATUSES = ['pending', 'changesRequested', 'approved']

export default async function RiderOnboardingPage() {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  if (session.user.role === 'rider') redirect('/rider')
  const email = session.user.email
  if (!email) redirect('/sign-in')

  const db = await getDb()
  const existing = await db
    .select()
    .from(riderApplications)
    .where(and(eq(riderApplications.applicantEmail, email), inArray(riderApplications.status, BLOCKING_STATUSES)))
    .then((rows) => rows[0])

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Rider onboarding</span>
          <h1 className="display">{existing ? 'Application status' : 'Deliver with MedSwift'}</h1>

          {existing ? (
            <section className="panel" style={{ maxWidth: 560, marginTop: 24 }}>
              <div className="panel-head">
                <div>
                  <h2>
                    {existing.status === 'pending'
                      ? 'Pending admin approval'
                      : existing.status === 'changesRequested'
                        ? 'Changes requested'
                        : 'Approved'}
                  </h2>
                  <p className="panel-sub">{existing.name} · {existing.vehicleType}</p>
                </div>
              </div>
              <p className="section-lead">
                {existing.status === 'pending' &&
                  'Your application is with our team for review. You will get rider access once it is approved.'}
                {existing.status === 'changesRequested' &&
                  `Our team asked for changes${existing.notes ? `: ${existing.notes}` : '.'} Reply to the review email with corrected details.`}
                {existing.status === 'approved' &&
                  'Your rider account is approved. Sign in again to open your rider console.'}
              </p>
            </section>
          ) : (
            <form action={submitRiderOnboarding} style={{ maxWidth: 520, display: 'grid', gap: 12, marginTop: 24 }}>
              <label>
                <span className="filter-label"><strong>Name</strong></span>
                <input name="name" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>Phone</strong></span>
                <input name="phone" type="tel" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>Vehicle type</strong></span>
                <select name="vehicleType" required defaultValue="Motorcycle" className="field-input" style={{ width: '100%' }}>
                  <option value="Motorcycle">Motorcycle</option>
                  <option value="Bicycle">Bicycle</option>
                  <option value="Car">Car</option>
                </select>
              </label>
              <label>
                <span className="filter-label"><strong>Vehicle number</strong></span>
                <input name="vehicleNumber" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>CNIC number</strong></span>
                <input
                  name="cnicNumber"
                  required
                  inputMode="numeric"
                  placeholder="42101-1234567-1"
                  aria-describedby="cnic-hint"
                  className="field-input"
                  style={{ width: '100%' }}
                />
                <span id="cnic-hint" className="panel-sub">13 digits, with or without dashes.</span>
              </label>
              <button type="submit" className="btn btn-primary">Submit application</button>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}
