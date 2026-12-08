'use client'

import { useEffect, useState } from 'react'
import { AREAS } from '../../src/data'
import type { AreaId } from '../../src/data'
import { AddressPicker } from '../../src/components/AddressPicker'

interface SavedAddress {
  id: string
  label: string
  recipientName: string
  phone: string
  addressLine: string
  area: AreaId
  lat: number | null
  lng: number | null
  isDefault: boolean
}

interface AddressForm {
  label: string
  recipientName: string
  phone: string
  addressLine: string
  area: AreaId
  lat: number | null
  lng: number | null
  isDefault: boolean
}

const EMPTY_FORM: AddressForm = {
  label: 'Home',
  recipientName: '',
  phone: '',
  addressLine: '',
  area: 'gulshan',
  lat: null,
  lng: null,
  isDefault: false,
}

const LABELS = ['Home', 'Work', 'Other']

export default function AddressBook() {
  const [addresses, setAddresses] = useState<SavedAddress[]>([])
  const [version, setVersion] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<AddressForm>(EMPTY_FORM)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/addresses')
      .then(async (res) => {
        if (!res.ok) return null
        return res.json()
      })
      .then((data) => {
        if (!active) return
        if (!data) {
          setError('Saved addresses are available to signed-in customer accounts.')
          return
        }
        setError(null)
        setAddresses(Array.isArray(data.addresses) ? data.addresses : [])
      })
      .catch(() => {
        if (active) setError('Could not load saved addresses.')
      })
    return () => {
      active = false
    }
  }, [version])

  const refresh = () => setVersion((value) => value + 1)

  const openNew = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setError(null)
    setFormOpen(true)
  }

  const openEdit = (address: SavedAddress) => {
    setEditingId(address.id)
    setForm({
      label: address.label,
      recipientName: address.recipientName,
      phone: address.phone,
      addressLine: address.addressLine,
      area: address.area,
      lat: address.lat,
      lng: address.lng,
      isDefault: address.isDefault,
    })
    setError(null)
    setFormOpen(true)
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.addressLine.trim()) {
      setError('Enter a street address.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(editingId ? `/api/addresses/${editingId}` : '/api/addresses', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Could not save address.')
        return
      }
      setFormOpen(false)
      setEditingId(null)
      setForm(EMPTY_FORM)
      refresh()
    } catch {
      setError('Could not save address.')
    } finally {
      setSaving(false)
    }
  }

  const makeDefault = async (address: SavedAddress) => {
    setError(null)
    try {
      const res = await fetch(`/api/addresses/${address.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: address.label,
          recipientName: address.recipientName,
          phone: address.phone,
          addressLine: address.addressLine,
          area: address.area,
          lat: address.lat,
          lng: address.lng,
          isDefault: true,
        }),
      })
      if (!res.ok) {
        setError('Could not set the default address.')
        return
      }
      refresh()
    } catch {
      setError('Could not set the default address.')
    }
  }

  const remove = async (address: SavedAddress) => {
    if (!window.confirm(`Delete the saved ${address.label} address?`)) return
    setError(null)
    try {
      const res = await fetch(`/api/addresses/${address.id}`, { method: 'DELETE' })
      if (!res.ok) {
        setError('Could not delete the address.')
        return
      }
      refresh()
    } catch {
      setError('Could not delete the address.')
    }
  }

  const fieldStyle = { width: '100%' } as const
  const labelStyle = { display: 'grid', gap: 6, fontSize: '0.8125rem', fontWeight: 600 } as const

  return (
    <div>
      <div className="panel-head">
        <div>
          <h2>Saved addresses</h2>
          <span className="panel-sub">Used at checkout for faster delivery.</span>
        </div>
        {!formOpen && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={openNew}>
            Add address
          </button>
        )}
      </div>

      {error && (
        <p className="promo-error" role="alert">
          {error}
        </p>
      )}

      {formOpen && (
        <form onSubmit={submit} className="panel" style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
          <label htmlFor="address-label" style={labelStyle}>
            Label
            <select
              id="address-label"
              className="field-input"
              style={fieldStyle}
              value={form.label}
              onChange={(event) => setForm({ ...form, label: event.target.value })}
            >
              {!LABELS.includes(form.label) && <option value={form.label}>{form.label}</option>}
              {LABELS.map((label) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="address-recipient" style={labelStyle}>
            Recipient name
            <input
              id="address-recipient"
              type="text"
              className="field-input"
              style={fieldStyle}
              value={form.recipientName}
              onChange={(event) => setForm({ ...form, recipientName: event.target.value })}
              required
            />
          </label>

          <label htmlFor="address-phone" style={labelStyle}>
            Phone
            <input
              id="address-phone"
              type="tel"
              className="field-input"
              style={fieldStyle}
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              required
            />
          </label>

          <AddressPicker
            value={{
              addressLine: form.addressLine,
              area: form.area,
              lat: form.lat,
              lng: form.lng,
            }}
            onChange={(next) =>
              setForm({
                ...form,
                addressLine: next.addressLine,
                area: next.area,
                lat: next.lat,
                lng: next.lng,
              })
            }
          />

          <label className="switch-row">
            <span>
              <strong>Set as default</strong>
              <span className="panel-sub">Used first at checkout.</span>
            </span>
            <input
              type="checkbox"
              className="switch"
              checked={form.isDefault}
              onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
            />
          </label>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Save address'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFormOpen(false)
                setEditingId(null)
                setForm(EMPTY_FORM)
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 ? (
        <p className="section-lead">No saved addresses yet. Add one to speed up checkout.</p>
      ) : (
        <ul className="orders-list">
          {addresses.map((address) => (
            <li key={address.id} className="portal-order">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <strong>
                    {address.label}
                    {address.isDefault ? ' · Default' : ''}
                  </strong>
                  <span>
                    {address.recipientName} · <span className="tabular-nums">{address.phone}</span>
                  </span>
                  <span>{address.addressLine}</span>
                  <span className="panel-sub">
                    {AREAS.find((item) => item.id === address.area)?.label ?? address.area}
                    {address.lat !== null && address.lng !== null ? (
                      <span className="tabular-nums">
                        {' '}
                        · {address.lat.toFixed(4)}, {address.lng.toFixed(4)}
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="portal-order-actions">
                  {!address.isDefault && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => makeDefault(address)}>
                      Set default
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(address)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(address)}>
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
