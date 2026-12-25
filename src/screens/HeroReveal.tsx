'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AREAS, formatPKR, freeDeliveryOver, sortOffers } from '../data'
import type { AreaId, Offer } from '../data'
import { Eta, PackTile, Verified } from '../components'
import { Icon } from '../icons'

const HERO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261029_084141_6ac02cf2-9847-4e03-9a9c-81a4ec81dd93.mp4'

const QUICK_TERMS = ['Panadol', 'Augmentin', 'Glycomet']

export function HeroReveal({
  offers,
  area,
  onAdd,
}: {
  offers: Offer[]
  area: AreaId
  onAdd?: (offer: Offer) => void
}) {
  const router = useRouter()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [query, setQuery] = useState('')
  const [videoReady, setVideoReady] = useState(false)
  const [paused, setPaused] = useState(false)
  const areaLabel = AREAS.find((item) => item.id === area)?.short ?? 'Gulshan-e-Iqbal'

  const { topOffers, medicineCount, pharmacyCount } = useMemo(() => {
    const live = sortOffers(
      offers.filter((offer) => offer.pharmacy.open && offer.pharmacy.verified && offer.qty > 0),
      'best',
    )
    const medIds = new Set<string>()
    const pharmIds = new Set<string>()
    const uniqueTop: Offer[] = []
    for (const offer of live) {
      if (!medIds.has(offer.medicine.id) && uniqueTop.length < 3) {
        uniqueTop.push(offer)
      }
      medIds.add(offer.medicine.id)
      pharmIds.add(offer.pharmacy.id)
    }
    return {
      topOffers: uniqueTop,
      medicineCount: medIds.size,
      pharmacyCount: pharmIds.size,
    }
  }, [offers])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = true
    video.playsInline = true
    if (video.readyState >= 2) setVideoReady(true)

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => {
      if (mq.matches) {
        video.pause()
        setPaused(true)
        return
      }
      if (!paused) {
        video.play().catch(() => {})
      } else {
        video.pause()
      }
    }
    syncMotion()
    mq.addEventListener('change', syncMotion)
    return () => mq.removeEventListener('change', syncMotion)
  }, [paused])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = query.trim()
    const params = new URLSearchParams({ area })
    if (trimmed) params.set('q', trimmed)
    router.push(`/browse?${params.toString()}`)
  }

  return (
    <section className="hero-cinematic" aria-label="MedSwift pharmacy network">
      <div className="wrap">
        <div className="hero-frame">
          <div className="hero-media" aria-hidden="true">
            <video
              ref={videoRef}
              className={`hero-video${videoReady ? ' is-ready' : ''}`}
              src={HERO_VIDEO_URL}
              width={1920}
              height={1080}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              onLoadedData={() => setVideoReady(true)}
            />
            <div className="hero-scrim" />
            <div className="hero-grain" />
          </div>

          <div className="hero-inner">
            <div className="hero-topbar">
              <span className="hero-status-pill hero-in hero-in--pop" style={{ '--d': '80ms' } as React.CSSProperties}>
                <span className="hero-live-dot" aria-hidden="true" />
                <span>Live in {areaLabel}</span>
              </span>

              <button
                type="button"
                className="hero-motion-btn hero-in hero-in--fade"
                style={{ '--d': '140ms' } as React.CSSProperties}
                onClick={() => setPaused((prev) => !prev)}
                aria-label={paused ? 'Play background motion' : 'Pause background motion'}
              >
                {paused ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M7 5h4v14H7zm6 0h4v14h-4z" />
                  </svg>
                )}
                <span>{paused ? 'Play' : 'Pause'}</span>
              </button>
            </div>

            <div className="hero-stage">
              <div className="hero-copy">
                <h1 className="hero-headline">
                  <span className="hero-mask-line">
                    <span className="hero-in hero-in--mask" style={{ '--d': '180ms' } as React.CSSProperties}>
                      Medicine from pharmacies
                    </span>
                  </span>
                  <span className="hero-mask-line">
                    <span className="hero-in hero-in--mask" style={{ '--d': '310ms' } as React.CSSProperties}>
                      <em className="hero-serif">around the corner.</em>
                    </span>
                  </span>
                </h1>

                <p className="hero-sub hero-in hero-in--soft" style={{ '--d': '460ms' } as React.CSSProperties}>
                  Live shelf stock from licensed neighbourhood pharmacies in Karachi.
                  Compare verified prices, upload a prescription, and pay on delivery.
                </p>

                <form
                  className="hero-search-pill hero-in hero-in--soft"
                  style={{ '--d': '560ms' } as React.CSSProperties}
                  onSubmit={submitSearch}
                  role="search"
                  aria-label="Search live medicine stock"
                >
                  <Icon name="search" size={18} className="hero-search-pill-icon" />
                  <label className="sr-only" htmlFor="hero-medicine-search">
                    Search medicine or salt
                  </label>
                  <input
                    id="hero-medicine-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search Panadol, Augmentin, insulin…"
                  />
                  <button type="submit" className="hero-pill-btn hero-pill-btn--solid">
                    <span>Find stock</span>
                    <Icon name="arrow-right" size={15} />
                  </button>
                </form>

                <div className="hero-quick-row hero-in hero-in--fade" style={{ '--d': '660ms' } as React.CSSProperties}>
                  <span className="hero-quick-kicker">Popular:</span>
                  {QUICK_TERMS.map((term) => (
                    <Link
                      key={term}
                      href={`/browse?q=${encodeURIComponent(term)}&area=${area}`}
                      className="hero-quick-chip"
                    >
                      {term}
                    </Link>
                  ))}
                </div>

                <div className="hero-cta-row hero-in hero-in--soft" style={{ '--d': '760ms' } as React.CSSProperties}>
                  <Link href={`/browse?area=${area}`} className="hero-pill-btn hero-pill-btn--solid hero-pill-btn--lg">
                    <span>Browse live stock</span>
                    <span className="hero-btn-disc" aria-hidden="true">
                      <Icon name="arrow-right" size={14} />
                    </span>
                  </Link>
                  <Link href="/rx" className="hero-pill-btn hero-pill-btn--glass hero-pill-btn--lg">
                    <Icon name="upload" size={16} />
                    <span>Upload prescription</span>
                  </Link>
                </div>
              </div>

              <aside
                className="hero-shelf-card hero-in hero-in--shelf"
                style={{ '--d': '520ms' } as React.CSSProperties}
                aria-label={`Top live stock in ${areaLabel}`}
              >
                <div className="hero-shelf-head">
                  <div>
                    <span className="hero-shelf-eyebrow">Verified shelf</span>
                    <strong>Open near {areaLabel}</strong>
                  </div>
                  <span className="hero-shelf-count tabular-nums">{medicineCount} live</span>
                </div>

                {topOffers.length === 0 ? (
                  <p className="hero-shelf-empty">No live offers right now. Upload your prescription to source stock.</p>
                ) : (
                  <ul className="hero-shelf-list">
                    {topOffers.map((offer) => (
                      <li key={`${offer.pharmacy.id}-${offer.medicine.id}`} className="hero-shelf-item">
                        <Link href={`/medicine/${offer.medicine.id}`} className="hero-shelf-pack" aria-label={`View ${offer.medicine.name}`}>
                          <PackTile medicine={offer.medicine} size="sm" />
                        </Link>
                        <div className="hero-shelf-info">
                          <Link href={`/medicine/${offer.medicine.id}`} className="hero-shelf-name">
                            {offer.medicine.name}
                          </Link>
                          <span className="hero-shelf-meta">
                            <Verified>{offer.pharmacy.name}</Verified>
                          </span>
                        </div>
                        <div className="hero-shelf-side">
                          <strong className="tabular-nums">{formatPKR(offer.price)}</strong>
                          <span className="hero-shelf-eta">
                            <Eta km={offer.distanceKm} />
                          </span>
                        </div>
                        {onAdd && (
                          <button
                            type="button"
                            className="hero-shelf-add"
                            onClick={() => onAdd(offer)}
                            aria-label={`Add ${offer.medicine.name} from ${offer.pharmacy.name}`}
                          >
                            <Icon name="plus" size={14} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <Link href={`/browse?area=${area}`} className="hero-shelf-foot">
                  <span>Compare all pharmacies</span>
                  <Icon name="arrow-right" size={14} />
                </Link>
              </aside>
            </div>

            <div className="hero-stats-bar hero-in hero-in--fade" style={{ '--d': '860ms' } as React.CSSProperties}>
              <div className="hero-stat-item">
                <Icon name="package" size={16} />
                <span className="tabular-nums">{medicineCount} medicines available</span>
              </div>
              <span className="hero-stat-sep" aria-hidden="true" />
              <div className="hero-stat-item">
                <Icon name="shield" size={16} />
                <span className="tabular-nums">{pharmacyCount} verified pharmacies open</span>
              </div>
              <span className="hero-stat-sep" aria-hidden="true" />
              <div className="hero-stat-item">
                <Icon name="bike" size={16} />
                <span className="tabular-nums">Free delivery over {formatPKR(freeDeliveryOver)}</span>
              </div>
              <span className="hero-stat-sep" aria-hidden="true" />
              <div className="hero-stat-item">
                <Icon name="cash" size={16} />
                <span>Cash on delivery</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
