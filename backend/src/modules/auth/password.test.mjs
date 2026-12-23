// Run: node --test src/modules/auth/password.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { hashPassword, readCookie, verifyPassword } from './password.ts'

test('a password matches only its own salted hash', async () => {
  const first = await hashPassword('correct horse battery')
  assert.notEqual(first, await hashPassword('correct horse battery'))
  assert.equal(await verifyPassword('correct horse battery', first), true)
  assert.equal(await verifyPassword('wrong password', first), false)
  assert.equal(await verifyPassword('anything', 'broken'), false)
})

test('readCookie finds an exact cookie name', () => {
  assert.equal(readCookie('a=1; cf_session=abc; xcf_session=no', 'cf_session'), 'abc')
  assert.equal(readCookie('xcf_session=no', 'cf_session'), undefined)
  assert.equal(readCookie(undefined, 'cf_session'), undefined)
})
