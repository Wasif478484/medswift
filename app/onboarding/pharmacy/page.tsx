import { redirect } from 'next/navigation'
import { and, eq, inArray } from 'drizzle-orm'
import { auth } from '../../../src/auth'
import { getDb } from '../../../src/db/client'
import { verifications } from '../../../src/db/schema'
import { AREAS } from '../../../src/data'
import { submitPharmacyOnboarding } from './actions'

export const dynamic = 'force-dynamic'

const BLOCKING_STATUSES = ['pending', 'changesRequested', 'approved']

export default async function PharmacyOnboardingPage() {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  if (session.user.role === 'pharmacy') redirect('/pharmacy')
  const email = session.user.email
  if (!email) redirect('/sign-in')

  const db = await getDb()
  const existing = await db
    .select()
    .from(verifications)
    .where(and(eq(verifications.applicantEmail, email), inArray(verifications.status, BLOCKING_STATUSES)))
    .then((rows) => rows[0])

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Pharmacy onboarding</span>
          <h1 className="display">{existing ? 'Application status' : 'Open your pharmacy on MedSwift'}</h1>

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
                  <p className="panel-sub">{existing.pharmacy} · {existing.area}</p>
                </div>
              </div>
              <p className="section-lead">
                {existing.status === 'pending' &&
                  'Your licence document is with our team for review. You will get pharmacy access once it is approved.'}
                {existing.status === 'changesRequested' &&
                  `Our team asked for changes${existing.notes ? `: ${existing.notes}` : '.'} Reply to the review email with corrected details.`}
                {existing.status === 'approved' &&
                  'Your pharmacy is approved. Sign in again to open your pharmacy console.'}
              </p>
            </section>
          ) : (
            <form
              action={submitPharmacyOnboarding}
              encType="multipart/form-data"
              style={{ maxWidth: 520, display: 'grid', gap: 12, marginTop: 24 }}
            >
              <label>
                <span className="filter-label"><strong>Pharmacy name</strong></span>
                <input name="pharmacy" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>Owner name</strong></span>
                <input name="owner" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>Area</strong></span>
                <select name="area" required defaultValue="" className="field-input" style={{ width: '100%' }}>
                  <option value="" disabled>Select your area</option>
                  {AREAS.map((area) => (
                    <option key={area.id} value={area.id}>{area.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="filter-label"><strong>Address</strong></span>
                <input name="address" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>Phone</strong></span>
                <input name="phone" type="tel" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>Licence number</strong></span>
                <input name="licence" required maxLength={200} className="field-input" style={{ width: '100%' }} />
              </label>
              <label>
                <span className="filter-label"><strong>Licence document</strong></span>
                <input
                  name="licenceFile"
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  aria-describedby="licence-hint"
                />
                <span id="licence-hint" className="panel-sub">PDF, JPG, PNG or WebP, up to 10 MB. Stored privately.</span>
              </label>
              <button type="submit" className="btn btn-primary">Submit application</button>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}
