'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { AREAS, CATEGORIES, formatPKR } from '../data'
import type { AreaId, Category, Offer } from '../data'
import { Badge, Eta, PackTile, Verified } from '../components'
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
}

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

  const groupedMedicines = useMemo(() => {
    const byMedicine = new Map<string, { best: Offer; storeCount: number }>()
    for (const offer of offers) {
      if (!offer.pharmacy.open || !offer.pharmacy.verified || offer.qty <= 0) continue
      const existing = byMedicine.get(offer.medicine.id)
      if (!existing) {
        byMedicine.set(offer.medicine.id, { best: offer, storeCount: 1 })
      } else {
        existing.storeCount += 1
      }
    }
    const all = Array.from(byMedicine.values())
    return selectedCategory
      ? all.filter((entry) => entry.best.medicine.category === selectedCategory)
      : all
  }, [offers, selectedCategory])

  return (
    <div className="storefront-home">
      <section className="wrap home-top">
        <div className="rx-action-banner">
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
            <h1 className="display catalog-title">
              {selectedCategory ?? `In stock near ${areaLabel}`}
            </h1>
            <p className="catalog-sub tabular-nums">
              {groupedMedicines.length}{' '}
              {groupedMedicines.length === 1 ? 'medicine' : 'medicines'} from verified open pharmacies
            </p>
          </div>
          <Link href={`/browse?area=${area}${selectedCategory ? `&category=${encodeURIComponent(selectedCategory)}` : ''}`} className="text-link">
            Advanced filters
            <Icon name="arrow-right" size={15} />
          </Link>
        </div>

        {groupedMedicines.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="search" size={24} />
            </span>
            <h2>No live stock in this category</h2>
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
                <article className="product-card" key={offer.medicine.id}>
                  <div className="product-card-top">
                    <Link
                      href={`/medicine/${offer.medicine.id}`}
                      className="product-pack-link"
                      aria-label={`View ${offer.medicine.name} details`}
                    >
                      <PackTile medicine={offer.medicine} size="sm" />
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
                      {storeCount > 1 && (
                        <Link
                          href={`/medicine/${offer.medicine.id}`}
                          className="product-compare-link"
                        >
                          {storeCount} pharmacies
                        </Link>
                      )}
                    </div>

                    {inCartQty > 0 ? (
                      <div className="qty" aria-label={`${offer.medicine.name} quantity in basket`}>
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
                        className="btn btn-primary btn-sm"
                        onClick={() => onAdd(offer)}
                      >
                        <Icon name="plus" size={14} />
                        Add
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
