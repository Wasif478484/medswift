'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { AREAS, CATEGORIES, formatPKR } from '../data'
import type { AreaId, Category, Offer, Pharmacy } from '../data'
import { Badge, Eta, PackTile, Stars, Verified } from '../components'
import { Icon } from '../icons'
import type { IconName } from '../icons'
import { useCart } from '../../app/providers'

const categoryIcons: Record<Category, IconName> = {
  'Pain & fever': 'thermometer',
  Antibiotics: 'capsule',
  Diabetes: 'droplet',
  Heart: 'heart',
  Vitamins: 'leaf',
  'Baby care': 'baby',
  'Digestive care': 'capsule',
}

const HOW_STEPS = [
  {
    num: '01',
    tag: 'Live inventory',
    title: 'Search real shelves, not guesses',
    body: 'See exact pack prices, stock counts, and estimated arrival times from licensed pharmacies closest to your block.',
    state: 'In stock · Verified',
    icon: 'search' as IconName,
  },
  {
    num: '02',
    tag: 'Pharmacist check',
    title: 'Upload once, verified properly',
    body: 'Prescription medicines are checked by a licensed pharmacist before packing so nothing risky ever leaves the counter.',
    state: 'Rx reviewed · Sealed',
    icon: 'shield' as IconName,
  },
  {
    num: '03',
    tag: 'Doorstep tracking',
    title: 'Watch one shared status to your door',
    body: 'Follow your rider on the live route from pickup to handover and settle cleanly with cash on delivery.',
    state: 'Dispatched · COD',
    icon: 'bike' as IconName,
  },
]

export function Home({
  area,
  offers,
  onAdd,
}: {
  area: AreaId
  offers: Offer[]
  onAdd: (offer: Offer) => void
}) {
  const cart = useCart()
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)
  const areaLabel = AREAS.find((item) => item.id === area)?.short ?? 'Gulshan-e-Iqbal'

  const { groupedMedicines, nearbyPharmacies } = useMemo(() => {
    const byMedicine = new Map<string, { best: Offer; storeCount: number }>()
    const byPharmacy = new Map<
      string,
      { pharmacy: Pharmacy; distanceKm: number; samples: Offer[] }
    >()

    for (const offer of offers) {
      if (!offer.pharmacy.open || !offer.pharmacy.verified || offer.qty <= 0) continue

      const existing = byMedicine.get(offer.medicine.id)
      if (!existing) {
        byMedicine.set(offer.medicine.id, { best: offer, storeCount: 1 })
      } else {
        existing.storeCount += 1
      }

      const pharmEntry = byPharmacy.get(offer.pharmacy.id)
      if (!pharmEntry) {
        byPharmacy.set(offer.pharmacy.id, {
          pharmacy: offer.pharmacy,
          distanceKm: offer.distanceKm,
          samples: [offer],
        })
      } else if (pharmEntry.samples.length < 2) {
        pharmEntry.samples.push(offer)
      }
    }

    const allMeds = Array.from(byMedicine.values())
    const pharmacies = Array.from(byPharmacy.values())
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 6)

    return {
      groupedMedicines: selectedCategory
        ? allMeds.filter((entry) => entry.best.medicine.category === selectedCategory)
        : allMeds,
      nearbyPharmacies: pharmacies,
    }
  }, [offers, selectedCategory])

  return (
    <div className="storefront-home">
      <section className="wrap home-top">
        <div className="rx-action-banner landing-reveal">
          <div className="rx-action-copy">
            <span className="rx-banner-icon" aria-hidden="true">
              <Icon name="file" size={20} />
            </span>
            <div>
              <strong>Have a prescription?</strong>
              <p>
                Upload a photo or PDF — a licensed pharmacist checks live stock in {areaLabel} before anything is dispensed.
              </p>
            </div>
          </div>
          <div className="rx-action-ctas">
            <Link href="/rx" className="btn btn-primary btn-sm">
              <Icon name="upload" size={16} />
              Upload Rx
            </Link>
            <Link href={`/browse?area=${area}`} className="btn btn-ghost btn-sm">
              All offers
            </Link>
          </div>
        </div>

        <div className="cat-pills" role="tablist" aria-label="Medicine categories">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === null}
            className={`cat-pill${selectedCategory === null ? ' is-active' : ''}`}
            onClick={() => setSelectedCategory(null)}
          >
            <Icon name="package" size={15} />
            <span>All medicines</span>
          </button>
          {CATEGORIES.map((category) => (
            <button
              key={category.name}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category.name}
              className={`cat-pill${selectedCategory === category.name ? ' is-active' : ''}`}
              onClick={() =>
                setSelectedCategory((prev) =>
                  prev === category.name ? null : category.name,
                )
              }
            >
              <Icon name={categoryIcons[category.name]} size={15} />
              <span>{category.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="wrap home-catalog" aria-label="Available medicines">
        <div className="catalog-head">
          <div>
            <span className="eyebrow">Live shelves</span>
            <h2 className="display catalog-title">
              {selectedCategory ?? `In stock near ${areaLabel}`}
            </h2>
            <p className="catalog-sub tabular-nums">
              {groupedMedicines.length}{' '}
              {groupedMedicines.length === 1 ? 'medicine' : 'medicines'} from verified open pharmacies
            </p>
          </div>
          <Link
            href={`/browse?area=${area}${selectedCategory ? `&category=${encodeURIComponent(selectedCategory)}` : ''}`}
            className="text-link"
          >
            Advanced filters
            <Icon name="arrow-right" size={15} />
          </Link>
        </div>

        {groupedMedicines.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="search" size={24} />
            </span>
            <h3>No live stock in this category</h3>
            <p>Try another category or upload your prescription for pharmacist sourcing.</p>
            <div className="empty-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSelectedCategory(null)}
              >
                Show all medicines
              </button>
              <Link href="/rx" className="btn btn-ghost btn-sm">
                Upload Rx
              </Link>
            </div>
          </div>
        ) : (
          <div className="medicine-grid">
            {groupedMedicines.map(({ best: offer, storeCount }) => {
              const inCartQty = cart.qtyFor(offer.medicine.id, offer.pharmacy.id)
              return (
                <article className="product-card landing-reveal" key={offer.medicine.id}>
                  <div className="product-card-stage">
                    <Link
                      href={`/medicine/${offer.medicine.id}`}
                      className="product-pack-link"
                      aria-label={`View ${offer.medicine.name} details`}
                    >
                      <PackTile medicine={offer.medicine} size="md" />
                    </Link>
                    <Badge tone={offer.medicine.rx ? 'rx' : 'ok'}>
                      {offer.medicine.rx ? 'Rx Required' : 'OTC'}
                    </Badge>
                  </div>

                  <div className="product-card-body">
                    <Link
                      href={`/medicine/${offer.medicine.id}`}
                      className="product-title"
                    >
                      {offer.medicine.name}
                    </Link>
                    <p className="product-salt">
                      {offer.medicine.salt} · {offer.medicine.strength}
                    </p>
                    <p className="product-pack">{offer.medicine.pack}</p>
                  </div>

                  <div className="product-pharmacy">
                    <Verified>{offer.pharmacy.name}</Verified>
                    <span className="product-eta">
                      <Icon name="clock" size={13} />
                      <Eta km={offer.distanceKm} />
                    </span>
                  </div>

                  <div className="product-card-foot">
                    <div className="product-price-wrap">
                      <strong className="product-price tabular-nums">
                        {formatPKR(offer.price)}
                      </strong>
                      <Link
                        href={`/medicine/${offer.medicine.id}`}
                        className="product-compare-link"
                      >
                        {storeCount} {storeCount === 1 ? 'pharmacy' : 'pharmacies'}
                      </Link>
                    </div>

                    {inCartQty > 0 ? (
                      <div className="qty" aria-label={`${offer.medicine.name} quantity in cart`}>
                        <button
                          type="button"
                          aria-label={`Decrease ${offer.medicine.name}`}
                          onClick={() => cart.updateQty(offer.medicine.id, inCartQty - 1)}
                        >
                          <Icon name="minus" size={14} />
                        </button>
                        <span className="tabular-nums">{inCartQty}</span>
                        <button
                          type="button"
                          aria-label={`Increase ${offer.medicine.name}`}
                          disabled={inCartQty >= offer.qty}
                          onClick={() => cart.updateQty(offer.medicine.id, inCartQty + 1)}
                        >
                          <Icon name="plus" size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm product-add-btn"
                        onClick={() => onAdd(offer)}
                      >
                        <Icon name="plus" size={14} />
                        <span>Add</span>
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="section section--mist landing-how" aria-labelledby="how-heading">
        <div className="wrap how-grid">
          <div className="how-intro landing-reveal">
            <span className="eyebrow">How it works</span>
            <h2 id="how-heading" className="display landing-serif-head">
              Calm pharmacy care,{' '}
              <em className="landing-serif">built for speed.</em>
            </h2>
            <p className="section-lead">
              No blind calls across five shops or guessing what is genuine. Every listing on MedSwift links straight to a verified shelf in Karachi.
            </p>
            <div className="how-fact">
              <span className="how-fact-icon" aria-hidden="true">
                <Icon name="verified" size={18} />
              </span>
              <div>
                <strong>Licensed pharmacies only</strong>
                <span>Drug licences are verified before any store goes live.</span>
              </div>
            </div>
          </div>

          <div className="how-steps">
            {HOW_STEPS.map((step) => (
              <article key={step.num} className="how-step landing-reveal">
                <span className="how-num tabular-nums">{step.num}</span>
                <div>
                  <span className="how-tag">{step.tag}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                  <span className="how-state">
                    <Icon name={step.icon} size={13} />
                    <span>{step.state}</span>
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {nearbyPharmacies.length > 0 && (
        <section className="wrap landing-pharmacies" aria-labelledby="nearby-heading">
          <div className="catalog-head">
            <div>
              <span className="eyebrow">Verified network</span>
              <h2 id="nearby-heading" className="display catalog-title">
                Open pharmacies in {areaLabel}
              </h2>
              <p className="catalog-sub">
                Neighbourhood chemists fulfilling live orders right now.
              </p>
            </div>
            <Link href={`/browse?area=${area}`} className="text-link">
              View all offers
              <Icon name="arrow-right" size={15} />
            </Link>
          </div>

          <div className="pharmacy-grid">
            {nearbyPharmacies.map(({ pharmacy, distanceKm, samples }) => (
              <article key={pharmacy.id} className="pharmacy-card landing-reveal">
                <div className="pharmacy-card-top">
                  <span className="pharmacy-monogram" aria-hidden="true">
                    {pharmacy.monogram}
                  </span>
                  <div className="pharmacy-title">
                    <h3>{pharmacy.name}</h3>
                    <div className="pharmacy-meta">
                      <Stars rating={pharmacy.rating} reviews={pharmacy.reviews} compact />
                      <span>·</span>
                      <span className="tabular-nums">{distanceKm.toFixed(1)} km</span>
                    </div>
                  </div>
                  <Badge tone="ok">Verified</Badge>
                </div>

                <span className="pharmacy-hours is-open">
                  <span className="live-dot" aria-hidden="true" />
                  <span>Open · {pharmacy.hours}</span>
                </span>

                <div className="pharmacy-stock">
                  {samples.map((sample) => (
                    <div key={sample.medicine.id} className="stock-row">
                      <span>{sample.medicine.name}</span>
                      <span className="stock-row-side tabular-nums">
                        {sample.qty <= 5 && <span className="stock-low">Low</span>}
                        {formatPKR(sample.price)}
                      </span>
                    </div>
                  ))}
                </div>

                <Link href={`/browse?area=${area}`} className="pharmacy-link">
                  <span>Shop {pharmacy.name}</span>
                  <Icon name="arrow-right" size={14} />
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="wrap landing-rx-wrap" aria-labelledby="rx-band-heading">
        <div className="rx-band landing-rx-band landing-reveal">
          <div className="rx-copy">
            <span className="eyebrow eyebrow--light">Prescription desk</span>
            <h2 id="rx-band-heading" className="display">
              Have a doctor&rsquo;s slip?{' '}
              <em className="landing-serif landing-serif--light">Let us match it.</em>
            </h2>
            <p>
              Take a quick photo or upload a PDF. A licensed pharmacist in {areaLabel} verifies dosage, checks live stock, and builds your cart for one-tap approval.
            </p>
            <div className="rx-actions">
              <Link href="/rx" className="btn btn-light">
                <Icon name="upload" size={16} />
                Upload prescription
              </Link>
              <span>JPG, PNG or PDF · Reviewed before dispatch</span>
            </div>
          </div>

          <div className="rx-visual" aria-hidden="true">
            <div className="rx-paper rx-paper--back" />
            <div className="rx-paper">
              <div className="rx-paper-head">
                <span className="rx-mark">Rx</span>
                <span>Karachi · Verified</span>
              </div>
              <span className="rx-line rx-line--name">Augmentin 625 mg</span>
              <span className="rx-line rx-line--small">Amoxicillin + clavulanate · 14 tablets</span>
              <span className="rx-line">1 tab twice daily · 7 days</span>
              <span className="rx-line">Matched at nearby pharmacy</span>
              <span className="rx-sign">Dr. S. Ahmed</span>
              <div className="rx-verified">
                <span>
                  <Icon name="check" size={11} />
                </span>
                <strong>Pharmacist approved</strong>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
