// Run: node --test src/lib/dashboard.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { countCompletedThisMonth, findRisks, recentActivity } from './dashboard.ts'

const now = new Date('2027-03-15T12:00:00')
const task = (fields) => ({ id: 't', title: 'T', status: 'OPEN', ownerId: 'u', dueDate: null, meetings: [{}], history: [], ...fields })

test('findRisks flags only open tasks, overdue first', () => {
  const risks = findRisks([
    task({ id: 'unowned', ownerId: null }),
    task({ id: 'late', dueDate: '2027-03-14T00:00:00.000Z' }),
    task({ id: 'dueToday', dueDate: '2027-03-15T00:00:00.000Z' }),
    task({ id: 'started', status: 'IN_PROGRESS', dueDate: '2027-03-15T00:00:00.000Z' }),
    task({ id: 'nextWeek', dueDate: '2027-03-22T00:00:00.000Z' }),
    task({ id: 'carried', meetings: [{}, {}, {}] }),
    task({ id: 'done', status: 'COMPLETED', ownerId: null }),
  ], now)
  assert.deepEqual(risks.map((r) => r.id), ['late', 'unowned', 'carried', 'dueToday'])
  assert.deepEqual(risks.map((r) => r.severity), ['high', 'medium', 'medium', 'low'])
  assert.equal(risks[1].nextStep, 'Assign an owner.')
})

test('completed count ignores earlier months and reopened tasks', () => {
  const done = (at) => [{ id: at, eventType: 'UPDATED', newValue: { status: 'COMPLETED' }, createdAt: at }]
  assert.equal(countCompletedThisMonth([
    task({ status: 'COMPLETED', history: done('2027-03-02T10:00:00') }),
    task({ status: 'COMPLETED', history: done('2027-02-02T10:00:00') }),
    task({ status: 'OPEN', history: done('2027-03-03T10:00:00') }),
  ], now), 1)
})

test('recentActivity is newest first and capped', () => {
  const history = ['01', '03', '02'].map((d) => ({ id: d, eventType: 'UPDATED', newValue: {}, createdAt: `2027-03-${d}` }))
  assert.deepEqual(recentActivity([task({ history })], 2).map((a) => a.id), ['03', '02'])
})
