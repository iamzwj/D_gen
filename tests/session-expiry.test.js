import test from 'node:test'
import assert from 'node:assert/strict'
import { sessionExpiry, migrateSession } from '../server/sessionExpiry.js'

test('next China calendar day at 08:00, even for pre-08:00 logins', () => {
  for (const time of ['00:00:00','07:59:59','08:00:00','09:51:20','23:59:59']) {
    const now = Date.parse('2026-12-23T'+time+'+08:00')
    assert.equal(sessionExpiry(now,true),Date.parse('2027-01-23T08:00:00+08:00'))
    assert.equal(sessionExpiry(now,false),now+43200000)
  }
})
test('migrate once without reviving expired or extending possible short sessions', () => {
  const now = Date.parse('2026-12-23T09:51:20+08:00')
  const old = {expiresAt: now+30*86400000}
  assert.ok(migrateSession(old,now))
  assert.equal(old.expiresAt,sessionExpiry(now,true))
  assert.equal(migrateSession(old,now),false)
  for (const offset of [-1,0,43200000]) assert.equal(migrateSession({expiresAt:now+offset},now),false)
})
