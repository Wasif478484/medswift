'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  AREAS,
  PHARMACIES,
  formatPKR,
  offersFor,
  sortOffers,
  stockStatus,
} from '../data'
import type { AreaId, Category, Offer, SortMode } from '../data'
import {
  Badge,
  Eta,
  PackTile,
  Stars,
  Verified,
} from '../components'
import { Icon } from '../icons'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'
import { useCart } from '../../app/providers'

type RxFilter = 'all' | 'otc' | 'rx'

function FilterPanel({
  openNow,
  onOpenNow,
  maxKm,
  onMaxKm,
  minRating,
  onMinRating,
  rxFilter,
  onRxFilter,
  pharmacyFilter,
  onPharmacy,
  onReset,
  activeCount,
}: {
  openNow: boolean
  onOpenNow: (value: boolean) => void
  maxKm: number
  onMaxKm: (value: number) => void
  minRating: number
  onMinRating: (value: number) => void
  rxFilter: RxFilter
  onRxFilter: (value: RxFilter) => void
  pharmacyFilter: string | null
  onPharmacy: (pharmacyId: string | null) => void
  onReset: () => void
  activeCount: number
}) {
  return (
    <div className="filters-inner">
      <div className="filters-head">
        <h2>Filters</h2>
        {activeCount > 0 && (
          <button type="button" className="text-link text-link--muted" onClick={onReset}>
            Reset
          </button>
        )}
      </div>

      <div className="filter-block">
        <label className="switch-row">
          <span>
            <strong>Open now</strong>
            <small>Hide closed pharmacies</small>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={openNow}
            onChange={(event) => onOpenNow(event.target.checked)}
          />
        </label>
      </div>

      <div className="filter-block">
        <div className="filter-label">
          <strong>Distance</strong>
          <span className="tabular-nums">{maxKm} km</span>
        </div>
        <input
          type="range"
          min="1"
          max="6"
          step="1"
          value={maxKm}
          onChange={(event) => onMaxKm(Number(event.target.value))}
          aria-label="Maximum distance in kilometres"
        />
      </div>

      <div className="filter-block">
        <div className="filter-label"><strong>Rating</strong></div>
        <div className="radio-list">
          {[
            { value: 0, label: 'Any rating' },
            { value: 4.5, label: '4.5 and above' },
            { value: 4, label: '4.0 and above' },
          ].map((option) => (
            <label className="radio-row" key={option.value}>
              <input
                type="radio"
                name="rating"
                checked={minRating === option.value}
                onChange={() => onMinRating(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="filter-block">
        <label className="filter-label" htmlFor="pharmacy-filter"><strong>Pharmacy</strong></label>
        <Select
          value={pharmacyFilter ?? 'all'}
          onValueChange={(value) => onPharmacy(value === 'all' ? null : value)}
        >
          <SelectTrigger id="pharmacy-filter" aria-label="Filter by pharmacy">
            <SelectValue placeholder="All pharmacies" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All pharmacies</SelectItem>
            {PHARMACIES.map((item) => (
              <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="filter-block">
        <div className="filter-label"><strong>Prescription</strong></div>
        <div className="segmented segmented--full">
          {[
            { value: 'all', label: 'All' },
            { value: 'otc', label: 'OTC' },
            { value: 'rx', label: 'Rx' },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              className={rxFilter === option.value ? 'is-active' : ''}
              aria-pressed={rxFilter === option.value}
              onClick={() => onRxFilter(option.value as RxFilter)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <p className="filters-note">
        Stock counts are updated by each pharmacy as it dispenses.
      </p>
    </div>
  )
}

export function Search({
  query,
  category,
  pharmacyFilter,
  area,
  onQuery,
  onCategory,
  onPharmacy,
  onHome,
  onAdd,
  onRx,
  onResetScope,
  offersFromServer,
}: {
  offersFromServer?: Offer[]
  query: string
  category: Category | null
  pharmacyFilter: string | null
  area: AreaId
  onQuery: (query: string) => void
  onCategory: (category: Category | null) => void
  onPharmacy: (pharmacyId: string | null) => void
  onHome: () => void
  onAdd: (medicineId: string, pharmacyId: string) => void
  onRx: () => void
  onResetScope: () => void
}) {
  const cart = useCart()
  const [openNow, setOpenNow] = useState(true)
  const [maxKm, setMaxKm] = useState(6)
  const [minRating, setMinRating] = useState(0)
  const [rxFilter, setRxFilter] = useState<RxFilter>('all')
  const [sort, setSort] = useState<SortMode>('best')
  const [filtersOpen, setFiltersOpen] = useState(false)

  const pharmacy = pharmacyFilter
    ? PHARMACIES.find((item) => item.id === pharmacyFilter)
    : null

  const allOffers = useMemo(
    () => offersFromServer ?? offersFor(query, area, category),
    [offersFromServer, query, area, category],
  )

  const offers = useMemo(() => {
    const filtered = allOffers.filter((offer) => {
      if (openNow && !offer.pharmacy.open) return false
      if (offer.distanceKm > maxKm) return false
      if (offer.pharmacy.rating < minRating) return false
      if (rxFilter === 'otc' && offer.medicine.rx) return false
      if (rxFilter === 'rx' && !offer.medicine.rx) return false
      if (pharmacyFilter && offer.pharmacy.id !== pharmacyFilter) return false
      return true
    })
    return sortOffers(filtered, sort)
  }, [
    allOffers,
    openNow,
    maxKm,
    minRating,
    rxFilter,
    pharmacyFilter,
    sort,
  ])

  const activeFilters =
    Number(!openNow) +
    Number(maxKm < 6) +
    Number(minRating > 0) +
    Number(rxFilter !== 'all') +
    Number(pharmacyFilter !== null)

  const scopeLabel = pharmacy
    ? pharmacy.name
    : category
      ? category
      : query
        ? query
        : 'All medicines'

  const resetFilters = () => {
    setOpenNow(true)
    setMaxKm(6)
    setMinRating(0)
    setRxFilter('all')
    onPharmacy(null)
    setSort('best')
  }

  const resetAll = () => {
    resetFilters()
    onResetScope()
  }

  return (
    <section className="search-page">
      <div className="wrap">
        <button type="button" className="back-link" onClick={onHome}>
          <Icon name="arrow-left" size={16} />
          Back to storefront
        </button>

        <div className="search-head">
          <div className="search-head-copy">
            <span className="eyebrow">Live stock · {AREAS.find((item) => item.id === area)?.short}</span>
            <h1 className="display">{scopeLabel}</h1>
            <p className="section-lead tabular-nums">
              {offers.length > 0
                ? `${offers.length} ${offers.length === 1 ? 'offer' : 'offers'} from ${new Set(offers.map((offer) => offer.pharmacy.id)).size} ${new Set(offers.map((offer) => offer.pharmacy.id)).size === 1 ? 'pharmacy' : 'pharmacies'} nearby.`
                : 'No live offers match these filters right now.'}
            </p>
          </div>
          <div className="search-head-area">
            <span className="eyebrow">Delivering to</span>
            <span className="search-area-label">
              {AREAS.find((item) => item.id === area)?.short}
            </span>
          </div>
        </div>

        <form className="search-bar" onSubmit={(event) => event.preventDefault()}>
          <Icon name="search" size={20} />
          <label className="sr-only" htmlFor="search-page-input">Search medicines</label>
          <input
            id="search-page-input"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Filter results by medicine, brand, salt or category"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => onQuery('')}
            >
              <Icon name="x" size={16} />
            </button>
          )}
        </form>

        {(category || pharmacy || query) && (
          <div className="scope-chips">
            {query && (
              <button type="button" className="filter-chip" onClick={() => onQuery('')}>
                {query} <Icon name="x" size={13} />
              </button>
            )}
            {category && (
              <button type="button" className="filter-chip" onClick={() => onCategory(null)}>
                {category} <Icon name="x" size={13} />
              </button>
            )}
            {pharmacy && (
              <button type="button" className="filter-chip" onClick={() => onPharmacy(null)}>
                {pharmacy.name} <Icon name="x" size={13} />
              </button>
            )}
            <button type="button" className="text-link text-link--muted" onClick={resetAll}>
              Clear all
            </button>
          </div>
        )}

        <div className="results-layout">
          <aside className={`filters${filtersOpen ? ' is-open' : ''}`}>
            <button
              type="button"
              className="filters-toggle"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <span><Icon name="sliders" size={17} /> Filters</span>
              <span className="filters-toggle-count tabular-nums">{activeFilters}</span>
              <Icon name="chevron-down" size={15} className="filters-chevron" />
            </button>
            <FilterPanel
              openNow={openNow}
              onOpenNow={setOpenNow}
              maxKm={maxKm}
              onMaxKm={setMaxKm}
              minRating={minRating}
              onMinRating={setMinRating}
              rxFilter={rxFilter}
              onRxFilter={setRxFilter}
              pharmacyFilter={pharmacyFilter}
              onPharmacy={onPharmacy}
              onReset={resetFilters}
              activeCount={activeFilters}
            />
          </aside>

          <div className="results">
            <div className="results-toolbar">
              <span className="tabular-nums">
                <strong>{offers.length}</strong> live {offers.length === 1 ? 'offer' : 'offers'}
              </span>
              <Select value={sort} onValueChange={(value) => setSort(value as SortMode)}>
                <SelectTrigger className="w-44" aria-label="Sort results">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="best">Best match</SelectItem>
                  <SelectItem value="cheapest">Lowest price</SelectItem>
                  <SelectItem value="fastest">Fastest delivery</SelectItem>
                  <SelectItem value="nearest">Nearest first</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {offers.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon"><Icon name="search" size={26} /></span>
                <h2>Nothing in stock with these filters</h2>
                <p>
                  Try a wider distance, a generic salt name, or upload your
                  prescription — a pharmacist can source it from the network.
                </p>
                <div className="empty-actions">
                  <button type="button" className="btn btn-ink" onClick={resetAll}>
                    Clear filters
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={onRx}>
                    Upload prescription
                  </button>
                </div>
              </div>
            ) : (
              <div className="offer-list">
                {offers.map((offer) => {
                  const status = stockStatus(offer.qty)
                  const closed = !offer.pharmacy.open
                  const inCartQty = cart.qtyFor(offer.medicine.id, offer.pharmacy.id)
                  return (
                    <article
                      className={`offer${closed ? ' offer--closed' : ''}`}
                      key={`${offer.medicine.id}-${offer.pharmacy.id}`}
                    >
                      <Link href={`/medicine/${offer.medicine.id}`} className="offer-pack">
                        <PackTile medicine={offer.medicine} size="lg" />
                        {offer.medicine.rx && <span className="rx-flag">Rx</span>}
                      </Link>
                      <div className="offer-main">
                        <div className="offer-title-row">
                          <h2>
                            <Link href={`/medicine/${offer.medicine.id}`}>
                              {offer.medicine.name}
                            </Link>
                          </h2>
                          <Badge tone={offer.medicine.rx ? 'rx' : 'ok'}>
                            {offer.medicine.rx ? 'Rx Required' : 'OTC'}
                          </Badge>
                        </div>
                        <p className="offer-salt">
                          {offer.medicine.salt} · {offer.medicine.form} · {offer.medicine.pack}
                        </p>
                        <div className="offer-pharmacy">
                          <span className="offer-store">{offer.pharmacy.name}</span>
                          <Verified />
                          <span aria-hidden="true">·</span>
                          <span>{offer.pharmacy.area}</span>
                        </div>
                        <div className="offer-meta">
                          <Stars rating={offer.pharmacy.rating} compact />
                          <span className="tabular-nums">{offer.distanceKm.toFixed(1)} km</span>
                          <span><Icon name="clock" size={14} /> <Eta km={offer.distanceKm} /></span>
                          {closed ? (
                            <Badge tone="neutral">{offer.pharmacy.hours}</Badge>
                          ) : (
                            <Badge tone="ok">Open now</Badge>
                          )}
                        </div>
                      </div>
                      <div className="offer-buy">
                        <strong className="offer-price tabular-nums">{formatPKR(offer.price)}</strong>
                        <span className={`stock-badge stock-badge--${status.tone}`}>
                          <span className="live-dot" aria-hidden="true" />
                          {status.label}
                        </span>
                        {inCartQty > 0 ? (
                          <div className="qty">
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
                            className="btn btn-primary btn-sm offer-add"
                            disabled={closed || offer.qty === 0}
                            onClick={() => onAdd(offer.medicine.id, offer.pharmacy.id)}
                          >
                            {closed ? 'Closed' : '+ Add'}
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            <p className="results-foot tabular-nums">
              Delivery from {formatPKR(49)} · Free over {formatPKR(1500)} · Stock updated by pharmacies
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
