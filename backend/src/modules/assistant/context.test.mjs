// Run: node --test src/modules/assistant/context.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { excerpt, pickSources, terms } from './context.ts'

const source = (title, text = '') => ({ type: 'task', title, link: '/', text })

test('terms drops short and common words', () => {
  assert.deepEqual(terms('What did we decide about the payment API?'), ['decide', 'payment', 'api'])
})

test('excerpt keeps the matching part of long text', () => {
  assert.match(excerpt(`${'x'.repeat(5000)} refund rules`, ['refund'], 200), /refund rules/)
})

test('pickSources puts matches first and respects the budget', () => {
  const list = [source('Newest', 'a'.repeat(60)), source('Older', 'b'.repeat(60)), source('Payment', 'payment failed')]
  assert.deepEqual(pickSources(list, 'payment status', 80).map(s => s.title), ['Payment', 'Newest'])
})
