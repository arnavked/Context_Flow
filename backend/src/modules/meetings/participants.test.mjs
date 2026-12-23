// Run: node --test src/modules/meetings/participants.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { participantLinks } from './participants.ts'

test('known people are linked, unknown names get one placeholder, duplicates are dropped', () => {
  const people = [{ id: 'account', name: 'Asha' }, { id: 'placeholder', name: 'asha' }]
  const links = participantLinks(['ASHA', 'asha', 'Ravi Kumar', 'ravi kumar'], people)
  assert.equal(links.length, 2)
  assert.deepEqual(links[0], { user: { connect: { id: 'account' } } })
  assert.equal(links[1].user.connectOrCreate.where.email, 'ravi%20kumar@participant.invalid')
  assert.deepEqual(participantLinks(['Asha'], people, ['account']), [])
})
