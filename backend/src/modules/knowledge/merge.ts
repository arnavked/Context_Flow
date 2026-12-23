/** Exact matches come first; meaning matches add up to `limit` documents that keywords missed. */
export function mergeResults<T extends { id: string }>(keyword: T[], meaning: T[], limit = 5) {
  const found = new Set(keyword.map(item => item.id))
  return [
    ...keyword.map(item => ({ ...item, match: 'keyword' as const })),
    ...meaning.filter(item => !found.has(item.id)).slice(0, limit).map(item => ({ ...item, match: 'meaning' as const })),
  ]
}
