import { RIDER_WEEK, formatPKR } from '../data'
import type { RiderJob } from '../data'
import { Badge, PortalHeader, RouteMap, Stars } from '../components'
import { Icon } from '../icons'

export function RiderPortal({
  online,
  activeJob,
  stage,
  queue,
  earnings,
  deliveries,
  onToggleOnline,
  onAcceptJob,
  onAdvanceJob,
  onHome,
  onToast,
}: {
  online: boolean
  activeJob: RiderJob | null
  stage: number
  queue: RiderJob[]
  earnings: number
  deliveries: number
  onToggleOnline: () => void
  onAcceptJob: (job: RiderJob) => void
  onAdvanceJob: () => void
  onHome: () => void
  onToast: (message: string) => void
}) {
  const maxWeek = Math.max(...RIDER_WEEK.map((item) => item.value))
  const progress = stage === 1 ? 72 : 34
  const pickupDone = stage >= 1
  const today = new Intl.DateTimeFormat('en-PK', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  return (
    <div className="portal">
      <PortalHeader
        role="Rider"
        userName="Hamza R."
        initials="HR"
        notificationCount={online ? queue.length : 0}
        onHome={onHome}
        onBell={() => onToast(`${queue.length} nearby ${queue.length === 1 ? 'delivery' : 'deliveries'} available.`)}
      />

      <div className="wrap portal-body portal-body--wide">
        <main className="portal-main">
          <div className="portal-page-head">
            <div>
              <span className="eyebrow">{today}</span>
              <h1 className="display portal-h1">Good afternoon, Hamza.</h1>
            </div>
            <label className={`online-toggle${online ? ' is-online' : ''}`}>
              <span className={`live-dot${online ? '' : ' is-off'}`} />
              <span>{online ? 'Online' : 'Offline'}</span>
              <input
                type="checkbox"
                className="switch"
                checked={online}
                onChange={onToggleOnline}
              />
            </label>
          </div>

          {!online && (
            <div className="portal-banner">
              <Icon name="power" size={18} />
              <div>
                <strong>You are offline.</strong>
                <span>Go online to receive nearby pickups and deliveries.</span>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onToggleOnline}>
                Go online
              </button>
            </div>
          )}

          <div className="kpi-grid">
            <div className="kpi">
              <span className="kpi-label">Earned today</span>
              <strong>{formatPKR(earnings)}</strong>
              <span className="kpi-foot kpi-foot--ok">
                <Icon name="trend" size={13} /> Includes delivery pay
              </span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Deliveries</span>
              <strong>{deliveries}</strong>
              <span className="kpi-foot"><Icon name="package" size={13} /> Completed today</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Rider rating</span>
              <strong>4.9</strong>
              <span className="kpi-foot"><Icon name="star" size={13} /> 214 lifetime</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Online time</span>
              <strong>5h 20m</strong>
              <span className="kpi-foot"><Icon name="clock" size={13} /> This shift</span>
            </div>
          </div>

          <div className="rider-layout">
            <section className="panel rider-active">
              <div className="panel-head">
                <div>
                  <h2>Active delivery</h2>
                  <span className="panel-sub">
                    {activeJob ? `Order ${activeJob.id}` : 'Nothing assigned right now'}
                  </span>
                </div>
                {activeJob && (
                  <Badge tone={stage === 1 ? 'brand' : 'warn'}>
                    {stage === 1 ? 'To customer' : 'To pharmacy'}
                  </Badge>
                )}
              </div>

              {activeJob ? (
                <>
                  <RouteMap
                    progress={progress}
                    meta={`${activeJob.distanceKm.toFixed(1)} km · ${stage === 1 ? '6 min' : '4 min'}`}
                    startLabel={activeJob.pickup.split(' · ')[0]}
                    endLabel={activeJob.drop}
                  />
                  <div className="rider-stops">
                    <div className={`rider-stop${pickupDone ? ' is-done' : ' is-current'}`}>
                      <span className="rider-stop-icon">
                        <Icon name={pickupDone ? 'check' : 'store'} size={16} />
                      </span>
                      <div>
                        <span>{pickupDone ? 'Collected' : 'Pickup'}</span>
                        <strong>{activeJob.pickup}</strong>
                      </div>
                      <span className="rider-stop-meta">{activeJob.items} items</span>
                    </div>
                    <div className={`rider-stop${pickupDone ? ' is-current' : ''}`}>
                      <span className="rider-stop-icon"><Icon name="home" size={16} /></span>
                      <div>
                        <span>{pickupDone ? 'Drop-off' : 'Then drop at'}</span>
                        <strong>{activeJob.customer} · {activeJob.drop}</strong>
                      </div>
                      <span className="rider-stop-meta">Cash {formatPKR(activeJob.cash)}</span>
                    </div>
                  </div>
                  <div className="rider-active-foot">
                    <div className="rider-pay">
                      <span>Delivery pay</span>
                      <strong>{formatPKR(activeJob.pay)}</strong>
                    </div>
                    <div className="rider-active-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onToast('Route opened in the rider app (demo).')}
                      >
                        <Icon name="route" size={15} />
                        Open route
                      </button>
                      <button type="button" className="btn btn-primary btn-sm" onClick={onAdvanceJob}>
                        {stage === 1 ? 'Mark as delivered' : "I've picked it up"}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="panel-empty rider-idle">
                  <span className="empty-icon"><Icon name="bike" size={24} /></span>
                  <strong>{online ? 'Waiting for a nearby pickup' : 'You are offline'}</strong>
                  <p>
                    {online
                      ? 'New jobs appear below. Accept one to start the route.'
                      : 'Go online to see delivery jobs near you.'}
                  </p>
                  {!online && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={onToggleOnline}>
                      Go online
                    </button>
                  )}
                </div>
              )}
            </section>

            <aside className="rider-side">
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>This week</h2>
                    <span className="panel-sub">Deliveries this week</span>
                  </div>
                  <span className="insight-total">{RIDER_WEEK.reduce((sum, item) => sum + item.value, 0)}</span>
                </div>
                <div className="bar-chart bar-chart--small" role="img" aria-label="Deliveries per day this week">
                  {RIDER_WEEK.map((item) => (
                    <div className="bar-col" key={item.day}>
                      <span
                        className="bar"
                        style={{ height: `${Math.max(14, (item.value / maxWeek) * 100)}%` }}
                      />
                      <span className="bar-label">{item.day}</span>
                    </div>
                  ))}
                </div>
                <div className="rider-week-foot">
                  <span><strong>{formatPKR(17460)}</strong> earned this week</span>
                  <Stars rating={4.9} compact />
                </div>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Nearby jobs</h2>
                    <span className="panel-sub">{queue.length} waiting for a rider</span>
                  </div>
                </div>
                {queue.length === 0 ? (
                  <div className="panel-empty">
                    <span className="empty-icon"><Icon name="check" size={20} /></span>
                    <strong>Queue clear</strong>
                    <p>New jobs will appear as orders are accepted.</p>
                  </div>
                ) : (
                  <div className="job-list">
                    {queue.map((job) => (
                      <article className="job-card" key={job.id}>
                        <div className="job-card-head">
                          <span className="mono-id">{job.id}</span>
                          <strong>{formatPKR(job.pay)}</strong>
                        </div>
                        <div className="job-route">
                          <span className="job-dot" />
                          <div>
                            <span>{job.pickup}</span>
                            <span className="job-line" />
                            <span>{job.drop}</span>
                          </div>
                        </div>
                        <div className="job-foot">
                          <span><Icon name="route" size={14} /> {job.distanceKm.toFixed(1)} km</span>
                          <span><Icon name="package" size={14} /> {job.items} items</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={!online || Boolean(activeJob)}
                            onClick={() => onAcceptJob(job)}
                          >
                            Accept
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                {!online && <p className="job-note">Go online to accept a job.</p>}
                {online && activeJob && <p className="job-note">Finish the active delivery to accept another.</p>}
              </section>
            </aside>
          </div>
        </main>
      </div>
    </div>
  )
}
