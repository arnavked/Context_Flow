// Run: node --test src/lib/recap.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { matchParticipant, toDateOnly } from './recap.ts'

test('toDateOnly keeps real dates and drops the rest', () => {
  assert.equal(toDateOnly('2027-01-05'), '2027-01-05')
  assert.equal(toDateOnly('2027-01-05T00:00:00.000Z'), '2027-01-05')
  for (const bad of [null, '', 'next Friday', '2027-02-30', '2027-13-01']) assert.equal(toDateOnly(bad), null)
})

test('matchParticipant only returns known participants', () => {
  assert.equal(matchParticipant(' priya nair ', ['Priya Nair']), 'Priya Nair')
  assert.equal(matchParticipant('Rahul', ['Priya Nair']), null)
  assert.equal(matchParticipant(null, ['Priya Nair']), null)
})
