import { prisma } from '../../config/database.js'
import { documentText, embed, queryText } from '../../services/embeddings.js'
import { logger } from '../../utils/logger.js'

const BATCH = 50
let running: Promise<void> | null = null

async function indexAll() {
  for (;;) {
    const chunks = await prisma.$queryRaw<{ id: string; content: string; title: string }[]>`
      SELECT c.id, c.content, d.title FROM "KnowledgeChunk" c JOIN "KnowledgeDocument" d ON d.id = c."documentId"
      WHERE c.embedding IS NULL ORDER BY c."createdAt" LIMIT ${BATCH}`
    if (!chunks.length) return
    const vectors = await embed(chunks.map(chunk => documentText(chunk.title, chunk.content)))
    for (const [i, chunk] of chunks.entries()) {
      await prisma.$executeRaw`UPDATE "KnowledgeChunk" SET embedding = ${JSON.stringify(vectors[i])}::vector WHERE id = ${chunk.id}`
    }
    logger.info('KNOWLEDGE_CHUNKS_INDEXED', { count: chunks.length })
  }
}

/** Embeds every passage that has no vector yet. Runs once at a time; a failure is retried by the next call. */
export function indexPending() {
  running ??= indexAll()
    .catch(error => { logger.error('KNOWLEDGE_INDEXING_FAILED', { error: (error as Error).message }) })
    .finally(() => { running = null })
  return running
}

export async function countPending() {
  const [row] = await prisma.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int AS count FROM "KnowledgeChunk" WHERE embedding IS NULL`
  return row?.count ?? 0
}

/** Documents whose closest passage is nearest to the query in meaning. */
export async function searchByMeaning(query: string) {
  const [vector] = await embed([queryText(query)])
  const target = JSON.stringify(vector)
  // shortcut: compares every stored passage; add an HNSW index if search gets slow.
  return prisma.$queryRaw<{ id: string; title: string; sourceType: string; contributorName: string | null; createdAt: Date; content: string }[]>`
    SELECT id, title, "sourceType", "contributorName", "createdAt", content FROM (
      SELECT DISTINCT ON (d.id) d.id, d.title, d."sourceType", d."contributorName", d."createdAt", c.content, c.embedding <=> ${target}::vector AS distance
      FROM "KnowledgeChunk" c JOIN "KnowledgeDocument" d ON d.id = c."documentId"
      WHERE c.embedding IS NOT NULL ORDER BY d.id, distance
    ) best ORDER BY distance LIMIT 35`
}
