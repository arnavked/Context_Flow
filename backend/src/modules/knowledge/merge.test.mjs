// Run: node --test src/modules/knowledge/merge.test.mjs   (Node 23.6+)
import assert from 'node:assert/strict'
import test from 'node:test'
import { mergeResults } from './merge.ts'

test('keyword matches lead, without duplicates, and meaning matches are capped', () => {
  const ids = (...list) => list.map(id => ({ id }))
  assert.deepEqual(mergeResults(ids('a', 'b'), ids('b', 'c', 'd', 'e'), 2).map(r => `${r.id}:${r.match}`), ['a:keyword', 'b:keyword', 'c:meaning', 'd:meaning'])
})
