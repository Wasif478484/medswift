'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { AREAS, etaFor, formatPKR, sortOffers, stockStatus } from '../../../src/data'
import type { Medicine, Offer } from '../../../src/data'
import { Badge, Eta, PackTile, Stars, StorefrontShell, Toast, Verified } from '../../../src/components'
import { Icon } from '../../../src/icons'
import { useCart } from '../../providers'

type DetailMedicine = Medicine & {
  manufacturer: string | null
  description: string | null
  storageInstructions: string | null
}

export function MedicineDetailView({
  medicine,
  offers,
}: {
  medicine: DetailMedicine
  offers: Offer[]
}) {
  const cart = useCart()
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'warn' } | null>(null)
  const areaLabel = AREAS.find((a) => a.id === cart.area)?.short ?? 'Gulshan-e-Iqbal'

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const liveOffers = useMemo(() => {
    const updated = offers.map((offer) => {
      const distanceKm = offer.pharmacy.distances?.[cart.area] ?? offer.distanceKm
      return {
        ...offer,
        distanceKm,
        etaMin: etaFor(distanceKm),
      }
    })
    return sortOffers(updated, 'cheapest')
  }, [offers, cart.area])

  const handleAdd = (offer: Offer) => {
    const error = cart.add(offer)
    setToast(
      error
        ? { message: error, tone: 'warn' }
        : { message: `Added ${medicine.name} from ${offer.pharmacy.name}`, tone: 'ok' },
    )
  }

  return (
    <StorefrontShell>
      <section className="med-detail-page">
        <div className="wrap">
          <Link href="/" className="back-link">
            <Icon name="arrow-left" size={16} />
            Back to storefront
          </Link>

          <div className="med-detail-hero">
            <div className="med-detail-pack">
              <PackTile medicine={medicine} size="lg" />
            </div>
            <div className="med-detail-head">
              <div className="med-detail-badges">
                <Badge tone={medicine.rx ? 'rx' : 'ok'}>
                  {medicine.rx ? 'Rx Required' : 'OTC'}
                </Badge>
                <Badge tone="neutral">{medicine.category}</Badge>
              </div>
              <h1 className="display">{medicine.name}</h1>
              <p className="med-detail-sub">
                {medicine.salt} · {medicine.strength} · {medicine.form} · {medicine.pack}
              </p>
              {medicine.description && (
                <p className="med-detail-desc">{medicine.description}</p>
              )}
              <div className={`med-rx-rule${medicine.rx ? ' is-rx' : ''}`}>
                <Icon name={medicine.rx ? 'shield' : 'check'} size={17} />
                <span>
                  {medicine.rx
                    ? 'Prescription rule: A valid doctor prescription is required and reviewed by a licensed pharmacist before dispensing.'
                    : 'Prescription rule: Available over the counter (OTC) with no prescription required.'}
                </span>
              </div>
            </div>
          </div>

          <div className="med-specs-panel panel">
            <h2 className="med-section-title">Medicine specifications</h2>
            <dl className="med-specs-grid">
              <div>
                <dt>Brand</dt>
                <dd>{medicine.brand}</dd>
              </div>
              <div>
                <dt>Active salt</dt>
                <dd>{medicine.salt}</dd>
              </div>
              <div>
                <dt>Strength</dt>
                <dd>{medicine.strength}</dd>
              </div>
              <div>
                <dt>Dosage form</dt>
                <dd>{medicine.form}</dd>
              </div>
              <div>
                <dt>Pack size</dt>
                <dd>{medicine.pack}</dd>
              </div>
              <div>
                <dt>Manufacturer</dt>
                <dd>{medicine.manufacturer ?? medicine.brand}</dd>
              </div>
              <div>
                <dt>Storage</dt>
                <dd>{medicine.storageInstructions ?? 'Store in a cool, dry place away from direct sunlight.'}</dd>
              </div>
              <div>
                <dt>Dispensing rule</dt>
                <dd>{medicine.rx ? 'Rx Required' : 'OTC (No Rx needed)'}</dd>
              </div>
            </dl>
          </div>

          <section className="panel med-offers-panel" aria-label="Pharmacy comparison">
            <div className="panel-head">
              <div>
                <h2>Available pharmacies near {areaLabel}</h2>
                <p className="panel-sub tabular-nums">
                  {liveOffers.length} open, verified, non-suspended{' '}
                  {liveOffers.length === 1 ? 'pharmacy' : 'pharmacies'} currently in stock
                </p>
              </div>
              {medicine.rx && (
                <Link href="/rx" className="btn btn-ghost btn-sm">
                  <Icon name="upload" size={15} />
                  Upload Rx
                </Link>
              )}
            </div>

            {liveOffers.length === 0 ? (
              <div className="panel-empty">
                <span className="empty-icon">
                  <Icon name="store" size={22} />
                </span>
                <strong>Currently out of stock across open pharmacies</strong>
                <p>Upload your prescription and a pharmacist can check upcoming restocks.</p>
                <Link href="/rx" className="btn btn-primary btn-sm">
                  Upload Rx
                </Link>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table med-compare-table">
                  <thead>
                    <tr>
                      <th>Pharmacy</th>
                      <th>Distance &amp; ETA</th>
                      <th>Stock &amp; Expiry</th>
                      <th className="num">Price</th>
                      <th className="num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveOffers.map((offer) => {
                      const status = stockStatus(offer.qty)
                      const inCartQty = cart.qtyFor(medicine.id, offer.pharmacy.id)
                      return (
                        <tr key={offer.pharmacy.id}>
                          <td>
                            <div className="compare-pharmacy">
                              <div className="compare-pharmacy-top">
                                <strong>{offer.pharmacy.name}</strong>
                                <Verified />
                              </div>
                              <span>
                                {offer.pharmacy.area} · <Stars rating={offer.pharmacy.rating} compact />
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="compare-eta">
                              <strong className="tabular-nums">{offer.distanceKm.toFixed(1)} km</strong>
                              <span><Eta km={offer.distanceKm} /></span>
                            </div>
                          </td>
                          <td>
                            <div className="compare-stock">
                              <span className={`stock-badge stock-badge--${status.tone}`}>
                                <span className="live-dot" aria-hidden="true" />
                                {status.label}
                              </span>
                              <span>Exp. {offer.expiry}</span>
                            </div>
                          </td>
                          <td className="num">
                            <strong className="offer-price tabular-nums">
                              {formatPKR(offer.price)}
                            </strong>
                          </td>
                          <td className="num">
                            <div className="compare-action">
                              {inCartQty > 0 ? (
                                <div className="qty">
                                  <button
                                    type="button"
                                    aria-label={`Decrease ${medicine.name}`}
                                    onClick={() => cart.updateQty(medicine.id, inCartQty - 1)}
                                  >
                                    <Icon name="minus" size={14} />
                                  </button>
                                  <span className="tabular-nums">{inCartQty}</span>
                                  <button
                                    type="button"
                                    aria-label={`Increase ${medicine.name}`}
                                    disabled={inCartQty >= offer.qty}
                                    onClick={() => cart.updateQty(medicine.id, inCartQty + 1)}
                                  >
                                    <Icon name="plus" size={14} />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => handleAdd(offer)}
                                >
                                  <Icon name="plus" size={14} />
                                  Add
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </section>
      {toast && <Toast message={toast.message} tone={toast.tone} />}
    </StorefrontShell>
  )
}
