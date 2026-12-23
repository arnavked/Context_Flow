// Run: node --test src/modules/transfers/rules.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { canHandOverTask, ownsDocument } from './rules.ts'

test('only the current owner can hand over an unfinished task', () => {
  assert.equal(canHandOverTask({ ownerId: 'a', status: 'OPEN' }, 'a'), true)
  assert.equal(canHandOverTask({ ownerId: 'a', status: 'COMPLETED' }, 'a'), false)
  assert.equal(canHandOverTask({ ownerId: 'b', status: 'OPEN' }, 'a'), false)
})

test('a document owner beats the contributor name', () => {
  const asha = { id: 'a', name: 'Asha' }
  assert.equal(ownsDocument({ ownerId: 'a', contributorName: 'Someone' }, asha), true)
  assert.equal(ownsDocument({ ownerId: 'b', contributorName: 'Asha' }, asha), false)
  assert.equal(ownsDocument({ ownerId: null, contributorName: ' asha ' }, asha), true)
  assert.equal(ownsDocument({ ownerId: null, contributorName: null }, asha), false)
})
