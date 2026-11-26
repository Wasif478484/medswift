import { useState } from 'react'
import type { Verification } from '../data'
import { Badge, Modal, PortalHeader } from '../components'
import { Icon } from '../icons'

export interface Flag {
  id: string
  title: string
  detail: string
  age: string
}

export function AdminPortal({
  queue,
  flags,
  onApprove,
  onRequestChanges,
  onResolveFlag,
  onHome,
  onToast,
}: {
  queue: Verification[]
  flags: Flag[]
  onApprove: (id: string) => void
  onRequestChanges: (id: string) => void
  onResolveFlag: (id: string) => void
  onHome: () => void
  onToast: (message: string) => void
}) {
  const [reviewing, setReviewing] = useState<Verification | null>(null)
  const today = new Intl.DateTimeFormat('en-PK', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  return (
    <div className="portal">
      <PortalHeader
        role="Admin"
        userName="Network admin"
        initials="NA"
        notificationCount={queue.length + flags.length}
        onHome={onHome}
        onBell={() => onToast(`${queue.length} licence reviews and ${flags.length} flags need attention.`)}
      />

      <div className="wrap portal-body portal-body--wide">
        <main className="portal-main">
          <div className="portal-page-head">
            <div>
              <span className="eyebrow">{today} · Karachi pilot</span>
              <h1 className="display portal-h1">Network control.</h1>
            </div>
            <button
              type="button"
              className="btn btn-ink btn-sm"
              onClick={() => onToast('Weekly network report generated (demo).')}
            >
              <Icon name="download" size={16} />
              Generate report
            </button>
          </div>

          <div className="kpi-grid">
            <div className="kpi">
              <span className="kpi-label">Pending licences</span>
              <strong>{queue.length}</strong>
              <span className="kpi-foot kpi-foot--warn">
                <Icon name="alert" size={13} /> Awaiting review
              </span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Active pharmacies</span>
              <strong>248</strong>
              <span className="kpi-foot kpi-foot--ok">
                <Icon name="trend" size={13} /> 12 joined this month
              </span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Orders today</span>
              <strong>1,284</strong>
              <span className="kpi-foot">
                <Icon name="package" size={13} /> 96.4% matched
              </span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Open flags</span>
              <strong>{flags.length}</strong>
              <span className="kpi-foot kpi-foot--warn">
                <Icon name="shield" size={13} /> Needs a decision
              </span>
            </div>
          </div>

          <div className="admin-grid">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Licence verification queue</h2>
                  <span className="panel-sub">
                    Confirm the licence and premises before a pharmacy can receive orders.
                  </span>
                </div>
                <Badge tone="brand">{queue.length} pending</Badge>
              </div>
              {queue.length === 0 ? (
                <div className="panel-empty">
                  <span className="empty-icon"><Icon name="check" size={22} /></span>
                  <strong>Queue clear</strong>
                  <p>Every licence application has been reviewed.</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table admin-table">
                    <thead>
                      <tr>
                        <th>Pharmacy</th>
                        <th>Area</th>
                        <th>Licence no.</th>
                        <th>Submitted</th>
                        <th><span className="sr-only">Action</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {queue.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <div className="table-medicine">
                              <span className="avatar avatar--soft">{item.pharmacy.slice(0, 1)}</span>
                              <div>
                                <strong>{item.pharmacy}</strong>
                                <span>{item.owner}</span>
                              </div>
                            </div>
                          </td>
                          <td>{item.area}</td>
                          <td className="mono-cell">{item.licence}</td>
                          <td>{item.submitted}</td>
                          <td className="num">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setReviewing(item)}
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="table-note">
                <Icon name="shield" size={14} />
                A pharmacy cannot go live until its drug sale licence is verified.
              </p>
            </section>

            <aside className="admin-side">
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Network health</h2>
                    <span className="panel-sub">Last 24 hours</span>
                  </div>
                </div>
                <div className="health-list">
                  <div className="health-row">
                    <div><span>Matching success</span><strong>96.4%</strong></div>
                    <span className="health-track"><span style={{ width: '96.4%' }} /></span>
                  </div>
                  <div className="health-row">
                    <div><span>Pharmacy acceptance</span><strong>92.1%</strong></div>
                    <span className="health-track"><span style={{ width: '92.1%' }} /></span>
                  </div>
                  <div className="health-row">
                    <div><span>Rider coverage</span><strong>89.7%</strong></div>
                    <span className="health-track"><span style={{ width: '89.7%' }} /></span>
                  </div>
                </div>
                <div className="health-facts">
                  <div><strong>42s</strong><span>median acceptance</span></div>
                  <div><strong>3.2 km</strong><span>average delivery</span></div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Open flags</h2>
                    <span className="panel-sub">Stock and compliance signals</span>
                  </div>
                </div>
                {flags.length === 0 ? (
                  <div className="panel-empty">
                    <span className="empty-icon"><Icon name="check" size={20} /></span>
                    <strong>No open flags</strong>
                    <p>The network is clear.</p>
                  </div>
                ) : (
                  <div className="flag-list">
                    {flags.map((flag) => (
                      <div className="flag-card" key={flag.id}>
                        <span className="flag-icon"><Icon name="alert" size={16} /></span>
                        <div>
                          <strong>{flag.title}</strong>
                          <span>{flag.detail}</span>
                          <small>{flag.age}</small>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onResolveFlag(flag.id)}
                        >
                          Resolve
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </aside>
          </div>
        </main>
      </div>

      {reviewing && (
        <Modal
          title={reviewing.pharmacy}
          description={`Licence application · ${reviewing.licence}`}
          onClose={() => setReviewing(null)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  onRequestChanges(reviewing.id)
                  setReviewing(null)
                }}
              >
                Request changes
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onApprove(reviewing.id)
                  setReviewing(null)
                }}
              >
                <Icon name="check" size={16} />
                Approve licence
              </button>
            </>
          }
        >
          <div className="review-grid">
            <div>
              <span className="eyebrow">Applicant</span>
              <strong>{reviewing.owner}</strong>
              <span>{reviewing.area}</span>
            </div>
            <div>
              <span className="eyebrow">Submitted</span>
              <strong>{reviewing.submitted}</strong>
              <span>Sindh Drug Control · licence record</span>
            </div>
          </div>
          <div className="review-doc">
            <span className="review-doc-icon"><Icon name="file" size={22} /></span>
            <div>
              <strong>Drug sale licence</strong>
              <span>{reviewing.licence} · expires March 2028</span>
            </div>
            <Badge tone="ok">On file</Badge>
          </div>
          <p className="review-note">{reviewing.notes}</p>
          <div className="review-docs">
            <span><Icon name="file" size={15} /> Licence copy.pdf</span>
            <span><Icon name="file" size={15} /> Premises photo.jpg</span>
          </div>
          <p className="review-disclaimer">
            Document previews are not shown in this prototype. In production
            this step verifies the licence against the regulator before activation.
          </p>
        </Modal>
      )}
    </div>
  )
}
