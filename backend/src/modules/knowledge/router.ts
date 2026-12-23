import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/database.js'
import { logger } from '../../utils/logger.js'
import { semanticEnabled } from '../../services/embeddings.js'
import { mergeResults } from './merge.js'
import { countPending, indexPending, searchByMeaning } from './semantic.js'

export const knowledgeRouter = Router()
const uploadSchema = z.object({ title: z.string().trim().min(1).max(200), contributorName: z.string().trim().max(120).optional().default(''), sourceType: z.enum(['TXT', 'MARKDOWN', 'CSV', 'JSON', 'PDF', 'DOCX']), content: z.string().trim().min(1).max(4_000_000), meetingId: z.string().cuid().nullable().optional() })
const meetingExists = async (id: string) => !!(await prisma.meeting.findUnique({ where: { id }, select: { id: true } }))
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

knowledgeRouter.get('/documents', async (req, res) => {
  const { meetingId } = z.object({ meetingId: z.string().cuid().optional() }).parse(req.query)
  const documents = await prisma.knowledgeDocument.findMany({ where: { meetingId }, select: { id: true, title: true, sourceType: true, sourceUrl: true, meetingId: true, contributorName: true, createdAt: true, owner: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } })
  res.json({ success: true, data: documents, requestId: res.locals.requestId })
})

knowledgeRouter.get('/documents/:id', async (req, res) => {
  const id = z.string().cuid().parse(req.params.id)
  const document = await prisma.knowledgeDocument.findUnique({ where: { id }, select: { id: true, title: true, sourceType: true, contributorName: true, createdAt: true, content: true, owner: { select: { id: true, name: true } }, meeting: { select: { id: true, title: true } } } })
  if (!document) return res.status(404).json({ success: false, message: 'Document not found', requestId: res.locals.requestId })
  res.json({ success: true, data: document, requestId: res.locals.requestId })
})

/** Attaches a document to a meeting, or detaches it with null. */
knowledgeRouter.patch('/documents/:id', async (req, res) => {
  const id = z.string().cuid().parse(req.params.id)
  const { meetingId } = z.object({ meetingId: z.string().cuid().nullable() }).parse(req.body)
  if (meetingId && !(await meetingExists(meetingId))) return res.status(400).json({ success: false, message: 'Meeting not found', requestId: res.locals.requestId })
  const { count } = await prisma.knowledgeDocument.updateMany({ where: { id }, data: { meetingId } })
  if (!count) return res.status(404).json({ success: false, message: 'Document not found', requestId: res.locals.requestId })
  res.json({ success: true, requestId: res.locals.requestId })
})

knowledgeRouter.post('/documents', async (req, res) => {
  const data = uploadSchema.parse(req.body)
  if (data.meetingId && !(await meetingExists(data.meetingId))) return res.status(400).json({ success: false, message: 'Meeting not found', requestId: res.locals.requestId })
  const chunks = splitIntoChunks(data.content)
  const document = await prisma.knowledgeDocument.create({ data: { ownerId: res.locals.user.id, title: data.title, sourceType: data.sourceType, contributorName: data.contributorName || null, content: data.content, meetingId: data.meetingId, chunks: { create: chunks.map((content, position) => ({ content, position })) } }, select: { id: true, title: true, sourceType: true, contributorName: true, createdAt: true } })
  logger.info('KNOWLEDGE_DOCUMENT_CREATED', { requestId: res.locals.requestId, documentId: document.id, sourceType: document.sourceType, chunkCount: chunks.length })
  if (semanticEnabled()) void indexPending() // the upload does not wait for this
  res.status(201).json({ success: true, message: 'Document added to team knowledge', data: document, requestId: res.locals.requestId })
})

knowledgeRouter.get('/search', async (req, res) => {
  const { q } = z.object({ q: z.string().trim().min(2).max(200) }).parse(req.query)
  const matches = await prisma.knowledgeDocument.findMany({ where: { OR: [{ title: { contains: q, mode: 'insensitive' } }, { content: { contains: q, mode: 'insensitive' } }, { contributorName: { contains: q, mode: 'insensitive' } }] }, select: { id: true, title: true, sourceType: true, contributorName: true, createdAt: true, content: true }, orderBy: { createdAt: 'desc' }, take: 30 })
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  const excerpt = ({ content, ...document }: (typeof matches)[number]) => { const lower = content.toLowerCase(); const index = Math.max(0, lower.indexOf(terms.find(term => lower.includes(term)) ?? terms[0] ?? '')); const start = Math.max(0, index - 100); return { ...document, snippet: `${start ? '…' : ''}${content.slice(start, start + 280)}${start + 280 < content.length ? '…' : ''}` } }
  let meaning: typeof matches = []
  let semantic: 'on' | 'off' | 'unavailable' = 'off'
  let pending = 0
  if (semanticEnabled()) {
    try {
      meaning = await searchByMeaning(q)
      pending = await countPending()
      semantic = 'on'
      if (pending) void indexPending()
    } catch (error) {
      // Keyword results are still useful, so a Gemini problem does not fail the search.
      semantic = 'unavailable'
      logger.error('SEMANTIC_SEARCH_FAILED', { requestId: res.locals.requestId, error: (error as Error).message })
    }
  }
  res.json({ success: true, data: mergeResults(matches.map(excerpt), meaning.map(excerpt)), semantic, pending, requestId: res.locals.requestId })
})
