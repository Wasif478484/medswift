export default function PartnersPage() {
  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Partners</span>
          <h1 className="display">One network. Two ways to join.</h1>
          <p className="section-lead">
            Licensed pharmacies put their shelves online; riders deliver
            medicines across Karachi. Both are role-gated staff accounts.
          </p>
          <div className="rules-grid">
            <div className="rule-col rule-col--do">
              <h3>Pharmacies</h3>
              <ul>
                <li>Accept and fulfil orders from nearby customers.</li>
                <li>Manage live stock counts and store status.</li>
                <li>Review uploaded prescriptions before dispensing.</li>
              </ul>
            </div>
            <div className="rule-col rule-col--dont">
              <h3>Riders</h3>
              <ul>
                <li>Accept jobs from a shared queue.</li>
                <li>Advance pickup and delivery on the shared order.</li>
                <li>Track earnings from completed deliveries.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
