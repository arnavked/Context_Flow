// Run: node --test src/lib/extractText.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { extractText, sourceTypeOf } from './extractText.ts'

test('file types are recognised by extension', () => {
  assert.equal(sourceTypeOf('Report.PDF'), 'PDF')
  assert.equal(sourceTypeOf('notes.final.docx'), 'DOCX')
  assert.equal(sourceTypeOf('old.doc'), null)
})

test('text is cleaned and empty or unsupported files are refused', async () => {
  assert.deepEqual(await extractText(new File([' a\u0000b '], 'x.txt')), { text: 'ab', sourceType: 'TXT' })
  await assert.rejects(extractText(new File(['  '], 'x.txt')), /No readable text/)
  await assert.rejects(extractText(new File(['x'], 'x.exe')), /Use a PDF/)
})
