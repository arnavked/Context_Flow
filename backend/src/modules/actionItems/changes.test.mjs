// Run: node --test src/modules/actionItems/changes.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { diff } from './changes.ts'

test('diff records only real changes', () => {
  const current = { status: 'OPEN', ownerId: 'a', dueDate: new Date('2027-01-05T00:00:00Z'), outcome: null }
  assert.deepEqual(diff(current, { status: 'OPEN', dueDate: new Date('2027-01-05'), outcome: null, ownerId: undefined }), { previous: {}, next: {} })
  assert.deepEqual(diff(current, { ownerId: null, dueDate: null }), {
    previous: { ownerId: 'a', dueDate: '2027-01-05T00:00:00.000Z' },
    next: { ownerId: null, dueDate: null },
  })
})
