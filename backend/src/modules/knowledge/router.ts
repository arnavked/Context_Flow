import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/database.js'
import { logger } from '../../utils/logger.js'

export const knowledgeRouter = Router()
const uploadSchema = z.object({ title: z.string().trim().min(1).max(200), contributorName: z.string().trim().max(120).optional().default(''), sourceType: z.enum(['TXT', 'MARKDOWN', 'CSV', 'JSON']), content: z.string().trim().min(1).max(4_000_000) })
const splitIntoChunks = (text: string) => {
  const paragraphs = text.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean)
  const chunks: string[] = []; let current = ''
  for (const paragraph of paragraphs) {
    if (current && current.length + paragraph.length > 1200) { chunks.push(current); current = '' }
    if (paragraph.length > 1200) { for (let i = 0; i < paragraph.length; i += 1200) chunks.push(paragraph.slice(i, i + 1200)) }
    else current = current ? `${current}\n\n${paragraph}` : paragraph
  }
  if (current) chunks.push(current)
  return chunks
}

knowledgeRouter.get('/documents', async (_req, res) => {
  const documents = await prisma.knowledgeDocument.findMany({ select: { id: true, title: true, sourceType: true, sourceUrl: true, contributorName: true, createdAt: true, owner: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } })
  res.json({ success: true, data: documents, requestId: res.locals.requestId })
})

knowledgeRouter.post('/documents', async (req, res) => {
  const data = uploadSchema.parse(req.body)
  const chunks = splitIntoChunks(data.content)
  const document = await prisma.knowledgeDocument.create({ data: { ownerId: res.locals.user.id, title: data.title, sourceType: data.sourceType, contributorName: data.contributorName || null, content: data.content, chunks: { create: chunks.map((content, position) => ({ content, position })) } }, select: { id: true, title: true, sourceType: true, contributorName: true, createdAt: true } })
  logger.info('KNOWLEDGE_DOCUMENT_CREATED', { requestId: res.locals.requestId, documentId: document.id, sourceType: document.sourceType, chunkCount: chunks.length })
  res.status(201).json({ success: true, message: 'Document added to team knowledge', data: document, requestId: res.locals.requestId })
})

knowledgeRouter.get('/search', async (req, res) => {
  const { q } = z.object({ q: z.string().trim().min(2).max(200) }).parse(req.query)
  const matches = await prisma.knowledgeDocument.findMany({ where: { OR: [{ title: { contains: q, mode: 'insensitive' } }, { content: { contains: q, mode: 'insensitive' } }, { contributorName: { contains: q, mode: 'insensitive' } }] }, select: { id: true, title: true, sourceType: true, contributorName: true, createdAt: true, content: true }, orderBy: { createdAt: 'desc' }, take: 30 })
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  const data = matches.map(({ content, ...document }) => { const lower = content.toLowerCase(); const index = Math.max(0, lower.indexOf(terms.find(term => lower.includes(term)) ?? terms[0] ?? '')); const start = Math.max(0, index - 100); return { ...document, snippet: `${start ? '…' : ''}${content.slice(start, start + 280)}${start + 280 < content.length ? '…' : ''}` } })
  res.json({ success: true, data, requestId: res.locals.requestId })
})
