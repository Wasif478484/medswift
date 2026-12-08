import test from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb } from '../src/db/test-db.ts'
import {
  MAX_ADDRESSES_PER_CUSTOMER,
  createAddress,
  deleteAddress,
  getAddress,
  listAddresses,
  parseAddressInput,
  updateAddress,
} from '../src/db/addresses.ts'

const base = {
  label: 'Home',
  recipientName: 'Test Customer',
  phone: '0300-0000000',
  addressLine: 'House 1, Street 2, Gulshan-e-Iqbal',
  area: 'gulshan',
  lat: 24.9205,
  lng: 67.0971,
  isDefault: false,
}

test('creates, lists, updates and deletes an address', async () => {
  const db = await createTestDb()
  const email = 'addresses-one@example.test'

  const created = await createAddress(db, email, base)
  assert.ok(created.id)
  assert.equal(created.customerEmail, email)
  assert.equal(created.label, 'Home')
  assert.equal(created.lat, base.lat)

  const list = await listAddresses(db, email)
  assert.equal(list.length, 1)
  assert.equal(list[0].id, created.id)

  const updated = await updateAddress(db, email, created.id, { ...base, label: 'Work', isDefault: true })
  assert.equal(updated?.label, 'Work')
  assert.equal(updated?.isDefault, true)
  assert.equal((await getAddress(db, email, created.id))?.label, 'Work')

  const deleted = await deleteAddress(db, email, created.id)
  assert.equal(deleted?.id, created.id)
  assert.equal(await getAddress(db, email, created.id), null)
  assert.equal((await listAddresses(db, email)).length, 0)
})

test('keeps addresses isolated between customers', async () => {
  const db = await createTestDb()
  const owner = 'address-owner@example.test'
  const other = 'address-other@example.test'
  const created = await createAddress(db, owner, base)

  assert.equal((await listAddresses(db, other)).length, 0)
  assert.equal(await getAddress(db, other, created.id), null)
  assert.equal(await updateAddress(db, other, created.id, { ...base, label: 'Hijacked' }), null)
  assert.equal(await deleteAddress(db, other, created.id), null)

  const stillThere = await getAddress(db, owner, created.id)
  assert.equal(stillThere?.label, 'Home')
})

test('only one address is the default', async () => {
  const db = await createTestDb()
  const email = 'address-defaults@example.test'

  const first = await createAddress(db, email, { ...base, label: 'Home', isDefault: true })
  const second = await createAddress(db, email, { ...base, label: 'Work', isDefault: true })
  let list = await listAddresses(db, email)
  assert.equal(list.filter((address) => address.isDefault).length, 1)
  assert.equal(list.find((address) => address.isDefault)?.id, second.id)

  await updateAddress(db, email, first.id, { ...base, label: 'Home', isDefault: true })
  list = await listAddresses(db, email)
  assert.equal(list.filter((address) => address.isDefault).length, 1)
  assert.equal(list.find((address) => address.isDefault)?.id, first.id)
})

test('caps saved addresses per customer', async () => {
  const db = await createTestDb()
  const email = 'address-limit@example.test'

  for (let index = 0; index < MAX_ADDRESSES_PER_CUSTOMER; index += 1) {
    await createAddress(db, email, { ...base, label: `Address ${index}` })
  }
  await assert.rejects(
    () => createAddress(db, email, { ...base, label: 'One too many' }),
    /limit/i,
  )
  assert.equal((await listAddresses(db, email)).length, MAX_ADDRESSES_PER_CUSTOMER)

  const other = await createAddress(db, 'address-limit-other@example.test', base)
  assert.ok(other.id)
})

test('rejects malformed address payloads', () => {
  assert.equal(parseAddressInput({ ...base, area: 'nowhere' }).ok, false)
  assert.equal(parseAddressInput({ ...base, label: '' }).ok, false)
  assert.equal(parseAddressInput({ ...base, lat: 24.9, lng: null }).ok, false)
  assert.equal(parseAddressInput({ ...base, lat: '24.9' }).ok, false)
  assert.equal(parseAddressInput({ ...base, lat: 91 }).ok, false)

  const parsed = parseAddressInput(base)
  assert.equal(parsed.ok, true)
  if (parsed.ok) {
    assert.equal(parsed.value.area, 'gulshan')
    assert.equal(parsed.value.isDefault, false)
  }
})
