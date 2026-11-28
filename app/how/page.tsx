export default function HowPage() {
  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">How MedSwift works</span>
          <h1 className="display">From search to doorstep.</h1>
          <p className="section-lead">
            Search live stock across licensed pharmacies, place a demo order,
            and track one shared status from pharmacy matching to delivery.
          </p>
          <ol className="stepper" aria-label="Order progress">
            <li className="step is-done"><span className="step-dot">1</span><span className="step-label">Search live stock</span></li>
            <li className="step is-done"><span className="step-dot">2</span><span className="step-label">Pharmacy matches and accepts</span></li>
            <li className="step is-current"><span className="step-dot">3</span><span className="step-label">Dispense and hand to rider</span></li>
            <li className="step"><span className="step-dot">4</span><span className="step-label">Delivered to your door</span></li>
          </ol>
        </div>
      </section>
    </main>
  )
}
