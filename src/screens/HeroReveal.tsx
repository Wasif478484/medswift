'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { AREAS, formatPKR, sortOffers } from '../data'
import type { AreaId, Offer } from '../data'
import { PackTile } from '../components'

export function HeroReveal({ offers, area }: { offers: Offer[]; area: AreaId }) {
  const [replayKey, setReplayKey] = useState(0)
  const areaLabel = AREAS.find((item) => item.id === area)?.short ?? 'Gulshan-e-Iqbal'

  const bestOffer = useMemo(() => {
    const live = offers.filter((offer) => offer.pharmacy.open && offer.pharmacy.verified && offer.qty > 0)
    return sortOffers(live, 'best')[0] ?? null
  }, [offers])

  return (
    <section className="hero-reveal" aria-label="MedSwift live stock">
      <div className="wrap">
        <div className="hero-reveal-row" key={replayKey}>
          <span className="hero-reveal-half hero-reveal-half--left" aria-hidden="true">MED</span>
          {bestOffer ? (
            <Link className="hero-reveal-window" href={`/medicine/${bestOffer.medicine.id}`}>
              <span className="hero-reveal-content">
                <PackTile medicine={bestOffer.medicine} size="sm" />
                <span className="hero-reveal-copy">
                  <strong>{bestOffer.medicine.name}</strong>
                  <small className="tabular-nums">
                    {formatPKR(bestOffer.price)} · {bestOffer.pharmacy.name}
                  </small>
                </span>
              </span>
            </Link>
          ) : (
            <span className="hero-reveal-window hero-reveal-window--empty">
              <span className="hero-reveal-content">No live offers in {areaLabel}</span>
            </span>
          )}
          <span className="hero-reveal-half hero-reveal-half--right" aria-hidden="true">SWIFT</span>
        </div>

        <div className="hero-reveal-foot">
          <p>
            Genuine medicine from licensed neighbourhood pharmacies in {areaLabel}.
            Live stock, verified stores and cash on delivery.
          </p>
          <span className="hero-reveal-rule" aria-hidden="true" />
          <div className="hero-reveal-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setReplayKey((key) => key + 1)}
            >
              Reveal again
            </button>
            <Link href="/browse" className="btn btn-primary btn-sm">
              Browse live stock
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
