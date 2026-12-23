/** Chooses which team records to send with a question. Pure, so it can be tested on its own. */

export interface Source {
  type: 'meeting' | 'task' | 'document' | 'transfer'
  title: string
  link: string
  text: string
}

const COMMON = new Set('the and for was were are has have had what who when where why how did does with about from that this any all our their can you'.split(' '))

export const terms = (question: string) =>
  [...new Set(question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])].filter(word => word.length >= 3 && !COMMON.has(word))

/** A window of long text around the first matching word. */
export function excerpt(text: string, words: string[], size: number) {
  if (text.length <= size) return text
  const lower = text.toLowerCase()
  const hits = words.map(word => lower.indexOf(word)).filter(index => index >= 0)
  const start = hits.length ? Math.max(0, Math.min(...hits) - Math.floor(size / 4)) : 0
  return text.slice(start, start + size)
}

/** Best word matches first, otherwise the order given (newest first), until the character budget is used. */
export function pickSources(sources: Source[], question: string, budget = 40_000, each = 1500) {
  const words = terms(question)
  const score = (source: Source) => { const all = `${source.title} ${source.text}`.toLowerCase(); return words.filter(word => all.includes(word)).length }
  const picked: Source[] = []
  let used = 0
  for (const { source } of sources.map(source => ({ source, score: score(source) })).sort((a, b) => b.score - a.score)) {
    const text = excerpt(source.text, words, each)
    if (used + text.length > budget) continue
    used += text.length
    picked.push({ ...source, text })
  }
  return picked
}
