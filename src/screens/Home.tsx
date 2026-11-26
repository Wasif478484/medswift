import { useMemo, useState } from 'react'
import {
  CATEGORIES,
  MEDICINES,
  formatPKR,
  nearestPharmacies,
  offersFor,
  pharmacyDistance,
  sortOffers,
  AREAS,
} from '../data'
import type { AreaId, Category } from '../data'
import {
  AreaSelect,
  Badge,
  Eta,
  PackTile,
  Stars,
  Verified,
} from '../components'
import { Icon } from '../icons'
import type { IconName } from '../icons'
import type { SearchParams } from '../types'

const categoryIcons: Record<Category, IconName> = {
  'Pain & fever': 'thermometer',
  Antibiotics: 'capsule',
  Diabetes: 'droplet',
  Heart: 'heart',
  Vitamins: 'leaf',
  'Baby care': 'baby',
}

const quickSearches = [
  'Panadol 500 mg',
  'Augmentin 625 mg',
  'Humulin 70/30',
  'Nimkol ORS',
]

const stats = [
  { value: '240+', label: 'licensed pharmacies' },
  { value: '14,800', label: 'medicines tracked' },
  { value: '28 min', label: 'median delivery' },
  { value: '4.8', label: 'average pharmacy rating' },
]

export function Home({
  area,
  onArea,
  onSearch,
  onRx,
  onPortal,
  onRider,
  onAdd,
}: {
  area: AreaId
  onArea: (area: AreaId) => void
  onSearch: (params: SearchParams) => void
  onRx: () => void
  onPortal: () => void
  onRider: () => void
  onAdd: (medicineId: string, pharmacyId: string) => void
}) {
  const [heroQuery, setHeroQuery] = useState('')
  const areaLabel = AREAS.find((item) => item.id === area)?.short ?? ''

  const heroOffers = useMemo(
    () =>
      sortOffers(
        offersFor('Panadol 500 mg', area).filter(
          (offer) =>
            offer.medicine.id === 'panadol-500' && offer.pharmacy.open,
        ),
        'nearest',
      ).slice(0, 3),
    [area],
  )

  const nearby = useMemo(() => nearestPharmacies(area).slice(0, 3), [area])

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <div className="hero-loc">
              <span className="live-dot" aria-hidden="true" />
              <span>Delivering to</span>
              <AreaSelect area={area} onChange={onArea} />
            </div>
            <h1 className="display hero-title">
              Genuine medicine,
              <br />
              from the pharmacy
              <br />
              <em>around the corner.</em>
            </h1>
            <p className="hero-lead">
              Search live stock across licensed pharmacies in Karachi. We match
              your order to the nearest one that has it, then send a rider to
              your door.
            </p>

            <form
              className="hero-search"
              onSubmit={(event) => {
                event.preventDefault()
                onSearch({ query: heroQuery })
              }}
            >
              <span className="hero-search-icon" aria-hidden="true">
                <Icon name="search" size={20} />
              </span>
              <label className="sr-only" htmlFor="hero-search-input">
                Search medicine, brand or salt
              </label>
              <input
                id="hero-search-input"
                value={heroQuery}
                onChange={(event) => setHeroQuery(event.target.value)}
                placeholder="Search medicine, brand or salt"
                autoComplete="off"
              />
              <button type="submit" className="btn btn-primary hero-search-btn">
                Check stock
                <Icon name="arrow-right" size={17} />
              </button>
            </form>

            <div className="hero-quick">
              <span className="hero-quick-label">Try</span>
              {quickSearches.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="chip"
                  onClick={() => {
                    setHeroQuery(item)
                    onSearch({ query: item })
                  }}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="hero-assurance">
              <span><Icon name="verified" size={16} /> Licence-verified stores</span>
              <span><Icon name="clock" size={16} /> Usually under 30 min</span>
              <span><Icon name="cash" size={16} /> Cash on delivery</span>
            </div>
          </div>

          <div className="hero-visual" aria-label="Live stock preview">
            <div className="live-panel">
              <div className="live-panel-head">
                <div>
                  <span className="panel-eyebrow">Live inventory</span>
                  <strong>{areaLabel}</strong>
                </div>
                <span className="panel-live">
                  <span className="live-dot" aria-hidden="true" />
                  {heroOffers.length} stores open
                </span>
              </div>

              <div className="app-card">
                <div className="app-card-head">
                  <div className="app-card-search">
                    <Icon name="search" size={15} />
                    <span>Panadol 500 mg</span>
                  </div>
                  <Badge tone="ok">Live</Badge>
                </div>
                <div className="app-card-meta">
                  <span>{heroOffers.length} nearby offers</span>
                  <span>Pack of 24 tablets</span>
                </div>

                <div className="mini-offers">
                  {heroOffers.map((offer) => (
                    <div className="mini-offer" key={offer.pharmacy.id}>
                      <PackTile medicine={offer.medicine} size="sm" />
                      <div className="mini-offer-info">
                        <strong>{offer.pharmacy.name}</strong>
                        <span>
                          {offer.distanceKm.toFixed(1)} km · <Eta km={offer.distanceKm} />
                        </span>
                      </div>
                      <div className="mini-offer-side">
                        <strong>{formatPKR(offer.price)}</strong>
                        <span className="stock-inline">
                          <span className="live-dot" aria-hidden="true" />
                          {offer.qty} in stock
                        </span>
                      </div>
                      <button
                        type="button"
                        className="mini-add"
                        aria-label={`Add ${offer.medicine.name} from ${offer.pharmacy.name} to basket`}
                        onClick={() => onAdd(offer.medicine.id, offer.pharmacy.id)}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="app-card-link"
                  onClick={() => onSearch({ query: 'Panadol 500 mg' })}
                >
                  Compare all nearby offers
                  <Icon name="arrow-right" size={16} />
                </button>
              </div>

              <div className="live-panel-foot">
                <span><Icon name="shield" size={15} /> Stock counts confirmed by each pharmacy</span>
                <span className="panel-time">Updated live</span>
              </div>
            </div>

            <div className="hero-float">
              <span className="hero-float-icon"><Icon name="bike" size={17} /></span>
              <div>
                <strong>Fastest nearby</strong>
                <span>18–24 min to your door</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="stats-band" aria-label="Network at a glance">
        <div className="wrap stats-grid">
          {stats.map((stat) => (
            <div className="stat" key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section" id="categories">
        <div className="wrap">
          <div className="section-head">
            <div>
              <span className="eyebrow">Browse the shelf</span>
              <h2 className="display">Start with what you need.</h2>
            </div>
            <p className="section-lead">
              Every result comes from a live shelf count at an open pharmacy —
              not a catalogue guess.
            </p>
          </div>

          <div className="cat-grid">
            {CATEGORIES.map((category) => {
              const count = MEDICINES.filter(
                (medicine) => medicine.category === category.name,
              ).length
              return (
                <button
                  key={category.name}
                  type="button"
                  className={`cat-card cat-card--${category.tone}`}
                  onClick={() => onSearch({ category: category.name })}
                >
                  <span className="cat-icon">
                    <Icon name={categoryIcons[category.name]} size={22} />
                  </span>
                  <span className="cat-name">{category.name}</span>
                  <span className="cat-meta">
                    {category.blurb}
                    <span>{count} medicines</span>
                  </span>
                  <span className="cat-arrow"><Icon name="arrow-right" size={16} /></span>
                </button>
              )
            })}
          </div>

          <div className="trending">
            <span className="trending-label">Popular now</span>
            {quickSearches.slice(0, 3).map((item) => (
              <button
                key={item}
                type="button"
                className="text-link"
                onClick={() => onSearch({ query: item })}
              >
                {item}
                <Icon name="arrow-right" size={14} />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--nearby">
        <div className="wrap">
          <div className="section-head section-head--row">
            <div>
              <span className="eyebrow">Near you</span>
              <h2 className="display">Pharmacies in {areaLabel}.</h2>
            </div>
            <div className="nearby-actions">
              <AreaSelect area={area} onChange={onArea} />
              <button
                type="button"
                className="text-link"
                onClick={() => onSearch({})}
              >
                See all stock
                <Icon name="arrow-right" size={15} />
              </button>
            </div>
          </div>

          <div className="pharmacy-grid">
            {nearby.map((pharmacy) => {
              const stockRows = Object.entries(pharmacy.stock).slice(0, 3)
              return (
                <article className="pharmacy-card" key={pharmacy.id}>
                  <div className="pharmacy-card-top">
                    <span className="pharmacy-monogram">{pharmacy.monogram}</span>
                    <div className="pharmacy-title">
                      <h3>{pharmacy.name}</h3>
                      <Verified />
                    </div>
                    <Badge tone={pharmacy.open ? 'ok' : 'neutral'}>
                      {pharmacy.open ? 'Open' : 'Closed'}
                    </Badge>
                  </div>
                  <div className="pharmacy-meta">
                    <Stars rating={pharmacy.rating} reviews={pharmacy.reviews} />
                    <span aria-hidden="true">·</span>
                    <span>{pharmacyDistance(pharmacy, area).toFixed(1)} km</span>
                    <span aria-hidden="true">·</span>
                    <Eta km={pharmacyDistance(pharmacy, area)} />
                  </div>
                  <div className={`pharmacy-hours${pharmacy.open ? ' is-open' : ''}`}>
                    <span className="live-dot" aria-hidden="true" />
                    {pharmacy.hours}
                  </div>
                  <div className="pharmacy-stock">
                    {stockRows.map(([medicineId, entry]) => {
                      const medicine = MEDICINES.find((item) => item.id === medicineId)
                      if (!medicine) return null
                      return (
                        <div className="stock-row" key={medicineId}>
                          <span>{medicine.name}</span>
                          <span className="stock-row-side">
                            {entry.qty < 10 && <span className="stock-low">Low</span>}
                            {formatPKR(entry.price)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  <button
                    type="button"
                    className="pharmacy-link"
                    onClick={() => onSearch({ pharmacyId: pharmacy.id })}
                  >
                    View live stock
                    <Icon name="arrow-right" size={15} />
                  </button>
                </article>
              )
            })}
          </div>
          <p className="nearby-note">
            Showing the three closest stores. New pharmacies join the network every week.
          </p>
        </div>
      </section>

      <section className="section section--mist" id="how">
        <div className="wrap how-grid">
          <div className="how-intro">
            <span className="eyebrow">How MedSwift works</span>
            <h2 className="display">Search, match, deliver. No store hopping.</h2>
            <p className="section-lead">
              One order goes to one nearby pharmacy with the medicine actually
              on its shelf. If it cannot fulfil, the order re-routes before you
              have to chase it.
            </p>
            <div className="how-fact">
              <span className="how-fact-icon"><Icon name="route" size={20} /></span>
              <div>
                <strong>28 minutes</strong>
                <span>median from order to doorstep across the pilot network</span>
              </div>
            </div>
          </div>
          <ol className="how-steps">
            <li className="how-step">
              <span className="how-num">01</span>
              <div>
                <span className="how-tag">Find</span>
                <h3>Search live stock</h3>
                <p>
                  Type a brand, salt or symptom. We check the shelf count at
                  every open pharmacy near your address.
                </p>
              </div>
            </li>
            <li className="how-step">
              <span className="how-num">02</span>
              <div>
                <span className="how-tag">Match</span>
                <h3>The closest pharmacy accepts</h3>
                <p>
                  Your order goes to the nearest store with stock. Rejected
                  orders re-enter matching automatically — no support call needed.
                </p>
              </div>
            </li>
            <li className="how-step">
              <span className="how-num">03</span>
              <div>
                <span className="how-tag">Track</span>
                <h3>A rider brings it to your door</h3>
                <p>
                  Follow the pickup and delivery, then pay by cash, card or
                  mobile wallet when it arrives.
                </p>
                <span className="how-state">
                  <span className="live-dot" aria-hidden="true" />
                  Order MS-2481 · Out for delivery
                </span>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="rx-band">
            <span className="rx-watermark" aria-hidden="true">Rx</span>
            <div className="rx-copy">
              <span className="eyebrow eyebrow--light">Prescriptions</span>
              <h2 className="display">
                Have a prescription? Let a pharmacist do the finding.
              </h2>
              <p>
                Upload a photo. A registered pharmacist verifies it, checks
                alternatives and live stock, then sends you the options to
                approve. Nothing is dispensed without that check.
              </p>
              <div className="rx-actions">
                <button type="button" className="btn btn-light" onClick={onRx}>
                  <Icon name="upload" size={18} />
                  Upload prescription
                </button>
                <span>No account needed · reviewed in ~10 min</span>
              </div>
            </div>
            <div className="rx-visual" aria-hidden="true">
              <div className="rx-paper rx-paper--back" />
              <div className="rx-paper">
                <div className="rx-paper-head">
                  <span>Prescription</span>
                  <span className="rx-mark">Rx</span>
                </div>
                <div className="rx-line rx-line--name">Ayesha K.</div>
                <div className="rx-line">Tab. Panadol 500 mg</div>
                <div className="rx-line rx-line--small">1 tablet, three times a day · 5 days</div>
                <div className="rx-line">Syp. Calpol 250 mg/5 ml</div>
                <div className="rx-line rx-line--small">5 ml at night · 3 days</div>
                <div className="rx-sign">Dr. S. Ahmed</div>
                <div className="rx-verified">
                  <span><Icon name="check" size={13} /></span>
                  Verified by a licensed pharmacist
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <span className="eyebrow">For partners</span>
              <h2 className="display">One network. Two ways to join.</h2>
            </div>
            <p className="section-lead">
              Pharmacies keep their shelves online. Riders keep the last mile
              moving. MedSwift connects both.
            </p>
          </div>
          <div className="partner-grid">
            <article className="partner-card">
              <span className="partner-icon"><Icon name="store" size={23} /></span>
              <h3 className="display">Put your shelves online.</h3>
              <p>
                Upload stock from Excel, accept orders in one tap, and see what
                your neighbourhood is searching for.
              </p>
              <ul>
                <li><Icon name="check" size={15} /> One pharmacy, one portal</li>
                <li><Icon name="check" size={15} /> Licence-verified network</li>
                <li><Icon name="check" size={15} /> Payouts every week</li>
              </ul>
              <button type="button" className="text-link" onClick={onPortal}>
                Open the pharmacy portal
                <Icon name="arrow-right" size={15} />
              </button>
            </article>
            <article className="partner-card">
              <span className="partner-icon partner-icon--red"><Icon name="bike" size={23} /></span>
              <h3 className="display">Deliver with MedSwift.</h3>
              <p>
                Accept a delivery, follow the optimised route, and collect the
                fare plus cash on delivery in one place.
              </p>
              <ul>
                <li><Icon name="check" size={15} /> Nearby pickups only</li>
                <li><Icon name="check" size={15} /> Route and earnings in the app</li>
                <li><Icon name="check" size={15} /> Weekly rider payouts</li>
              </ul>
              <button type="button" className="text-link" onClick={onRider}>
                Open the rider portal
                <Icon name="arrow-right" size={15} />
              </button>
            </article>
          </div>
        </div>
      </section>
    </>
  )
}
