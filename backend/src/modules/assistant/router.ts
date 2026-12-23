import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/database.js'
import { semanticEnabled } from '../../services/embeddings.js'
import { answerFromSources } from '../../services/gemini.js'
import { logger } from '../../utils/logger.js'
import { searchByMeaning } from '../knowledge/semantic.js'
import { pickSources, terms, type Source } from './context.js'

export const assistantRouter = Router()

const day = (date: Date | null) => date?.toISOString().slice(0, 10) ?? 'none'

async function findDocuments(question: string): Promise<Source[]> {
  const source = (document: { title: string; contributorName: string | null; content: string }): Source =>
    ({ type: 'document', title: document.title, link: `/knowledge?q=${encodeURIComponent(document.title)}`, text: `Contributor: ${document.contributorName ?? 'unknown'}. ${document.content}` })
  const words = terms(question).slice(0, 8)
  const exact = words.length
    ? await prisma.knowledgeDocument.findMany({ where: { OR: words.flatMap(word => [{ title: { contains: word, mode: 'insensitive' as const } }, { content: { contains: word, mode: 'insensitive' as const } }]) }, orderBy: { createdAt: 'desc' }, take: 10 })
    : []
  let close: Awaited<ReturnType<typeof searchByMeaning>> = []
  if (semanticEnabled()) {
    try { close = (await searchByMeaning(question)).slice(0, 8) }
    catch (error) { logger.error('SEMANTIC_SEARCH_FAILED', { error: (error as Error).message }) }
  }
  // A passage found by meaning is more useful than the start of the same document.
  const byMeaning = new Set(close.map(document => document.id))
  const found = [...close, ...exact.filter(document => !byMeaning.has(document.id))]
  if (found.length) return found.map(source)
  return (await prisma.knowledgeDocument.findMany({ orderBy: { createdAt: 'desc' }, take: 5 })).map(source)
}

async function findRecords(question: string): Promise<Source[]> {
  const [tasks, meetings, transfers, documents] = await Promise.all([
    // OPEN and IN_PROGRESS sort before COMPLETED, so unfinished work is kept first.
    prisma.actionItem.findMany({ include: { owner: true, originMeeting: true }, orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }], take: 150 }),
    prisma.meeting.findMany({ include: { decisions: true, participants: { include: { user: true } } }, orderBy: { meetingDate: 'desc' }, take: 40 }),
    prisma.workTransfer.findMany({ include: { fromUser: true, toUser: true, items: { include: { actionItem: true } } }, orderBy: { createdAt: 'desc' }, take: 10 }),
    findDocuments(question),
  ])
  return [
    ...tasks.map((task): Source => ({ type: 'task', title: task.title, link: '/action-items', text: `Status ${task.status}, priority ${task.priority}, owner ${task.owner?.name ?? 'none'}, due ${day(task.dueDate)}, from meeting ${task.originMeeting?.title ?? 'none'}. ${task.description} ${task.outcome ? `Outcome: ${task.outcome}` : ''}` })),
    ...meetings.map((meeting): Source => ({ type: 'meeting', title: meeting.title, link: `/meetings/${meeting.id}`, text: `Date ${day(meeting.meetingDate)}. Participants: ${meeting.participants.map(item => item.user.name).join(', ')}. Decisions: ${meeting.decisions.map(item => item.description).join('; ') || 'none recorded'}. ${meeting.summary ? `Summary: ${meeting.summary}` : `Agenda: ${meeting.agenda}. Transcript: ${meeting.transcript}`}` })),
    ...documents,
    ...transfers.map((transfer): Source => ({ type: 'transfer', title: `Handover from ${transfer.fromUser.name} to ${transfer.toUser.name}`, link: '/work-transfers', text: `Date ${day(transfer.createdAt)}. Tasks: ${transfer.items.map(item => item.actionItem.title).join('; ') || 'none'}. Note: ${transfer.note ?? 'none'}` })),
  ]
}

assistantRouter.post('/', async (req, res) => {
  const { question } = z.object({ question: z.string().trim().min(3).max(1000) }).parse(req.body)
  const sources = pickSources(await findRecords(question), question)
  if (!sources.length) return res.json({ success: true, data: { answer: 'There are no meetings, tasks or documents to answer from yet.', sources: [] }, requestId: res.locals.requestId })
  const { answer, used } = await answerFromSources(question, res.locals.user.name, sources, res.locals.requestId)
  const cited = [...new Set(used)].flatMap(number => sources[number - 1] ?? []).map(({ type, title, link }) => ({ type, title, link }))
  res.json({ success: true, data: { answer, sources: cited }, requestId: res.locals.requestId })
})
