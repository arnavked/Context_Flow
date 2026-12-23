import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/database.js'
import { generateRecap } from '../../services/gemini.js'
import { logger } from '../../utils/logger.js'
import { participantLinks } from './participants.js'
import { requireAdmin } from '../auth/router.js'

export const meetingRouter = Router()
const includeMeeting = { participants: { include: { user: true } }, decisions: true, actionLinks: { include: { actionItem: { include: { owner: true } } } } } as const
const createSchema = z.object({ title: z.string().trim().min(1), agenda: z.string().default(''), meetingDate: z.string().datetime(), meetingType: z.enum(['TEAM_MEETING','PROJECT_REVIEW','SPRINT_PLANNING','CLIENT_MEETING','TECHNICAL_DISCUSSION','OTHER']), participantIds: z.array(z.string()).default([]), participantNames: z.array(z.string().trim().min(1).max(120)).max(100).default([]), transcript: z.string().default(''), transcriptSource: z.string().nullable().optional() })
const recapSchema = z.object({ summary: z.string().trim().min(1), decisions: z.array(z.object({ description: z.string().trim().min(1), supportingQuote: z.string().nullable().optional() })), actionItems: z.array(z.object({ title: z.string().trim().min(1), description: z.string().default(''), suggestedOwner: z.string().nullable().optional(), dueDate: z.union([z.iso.date(), z.iso.datetime()]).nullable().optional(), supportingQuote: z.string().nullable().optional() })) })
const idSchema = z.string().cuid()
const requestId = (res: import('express').Response) => res.locals.requestId as string
// No defaults here: a field left out of an update must stay as it is.
const { title, meetingDate, meetingType, participantNames } = createSchema.shape
const updateSchema = z.object({ title, meetingDate, meetingType, agenda: z.string(), transcript: z.string(), participantNames: participantNames.unwrap() }).partial()
// Accounts come first, so they win over placeholders with the same name.
const knownPeople = async () => (await prisma.user.findMany({ select: { id: true, name: true, passwordHash: true } })).sort((a, b) => Number(!!b.passwordHash) - Number(!!a.passwordHash))
meetingRouter.get('/users', async (_req, res) => res.json({ success: true, data: await prisma.user.findMany({ orderBy: { name: 'asc' } }) }))
meetingRouter.get('/meetings', async (_req, res) => res.json({ success: true, data: await prisma.meeting.findMany({ include: includeMeeting, orderBy: { meetingDate: 'desc' } }) }))
meetingRouter.post('/meetings', async (req, res) => {
  const data = createSchema.parse(req.body)
  const links = participantLinks(data.participantNames, await knownPeople(), data.participantIds)
  const meeting = await prisma.meeting.create({ data: { title: data.title, agenda: data.agenda, meetingDate: new Date(data.meetingDate), meetingType: data.meetingType, transcript: data.transcript, transcriptSource: data.transcriptSource, participants: { create: [...data.participantIds.map(userId => ({ user: { connect: { id: userId } } })), ...links] } }, include: includeMeeting })
  logger.info('MEETING_CREATED', { requestId: requestId(res), meetingId: meeting.id })
  res.status(201).json({ success: true, message: 'Meeting created successfully', data: meeting, requestId: requestId(res) })
})
meetingRouter.get('/meetings/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id); const meeting = await prisma.meeting.findUnique({ where: { id }, include: includeMeeting })
  if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found', requestId: requestId(res) })
  res.json({ success: true, data: meeting, requestId: requestId(res) })
})
meetingRouter.patch('/meetings/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id); const { participantNames, meetingDate, ...data } = updateSchema.parse(req.body)
  const current = await prisma.meeting.findUnique({ where: { id }, include: { participants: { include: { user: true } } } })
  if (!current) return res.status(404).json({ success: false, message: 'Meeting not found', requestId: requestId(res) })
  // People already on the meeting are preferred, so saving unchanged names keeps the same records.
  const participants = participantNames ? { deleteMany: {}, create: participantLinks(participantNames, [...current.participants.map(item => item.user), ...await knownPeople()]) } : undefined
  const meeting = await prisma.meeting.update({ where: { id }, data: { ...data, meetingDate: meetingDate ? new Date(meetingDate) : undefined, participants }, include: includeMeeting })
  logger.info('MEETING_UPDATED', { requestId: requestId(res), meetingId: id }); res.json({ success: true, data: meeting, requestId: requestId(res) })
})
meetingRouter.delete('/meetings/:id', requireAdmin, async (req, res) => {
  const id = idSchema.parse(req.params.id)
  // Decisions go with the meeting; its action items are kept (the schema only clears their origin).
  const { count } = await prisma.meeting.deleteMany({ where: { id } })
  if (!count) return res.status(404).json({ success: false, message: 'Meeting not found', requestId: requestId(res) })
  logger.info('MEETING_DELETED', { requestId: requestId(res), meetingId: id, userId: res.locals.user.id }); res.json({ success: true, requestId: requestId(res) })
})
meetingRouter.post('/meetings/:id/transcript', async (req, res) => {
  const id = idSchema.parse(req.params.id); const data = z.object({ transcript: z.string(), transcriptSource: z.string().optional() }).parse(req.body)
  const meeting = await prisma.meeting.update({ where: { id }, data }); logger.info('TRANSCRIPT_SAVED', { requestId: requestId(res), meetingId: id, characters: data.transcript.length }); res.json({ success: true, data: meeting, requestId: requestId(res) })
})
meetingRouter.post('/meetings/:id/ai/recap', async (req, res) => {
  const id = idSchema.parse(req.params.id); const meeting = await prisma.meeting.findUnique({ where: { id }, include: { participants: { include: { user: true } } } })
  if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found', requestId: requestId(res) })
  if (!meeting.transcript.trim()) return res.status(422).json({ success: false, message: 'Meeting transcript is empty', requestId: requestId(res) })
  const recap = await generateRecap(meeting, requestId(res)); res.json({ success: true, data: recap, requestId: requestId(res) })
})
meetingRouter.post('/meetings/:id/ai/recap/approve', async (req, res) => {
  const id = idSchema.parse(req.params.id); const recap = recapSchema.parse(req.body)
  const meeting = await prisma.meeting.findUnique({ where: { id }, include: { participants: { include: { user: true } } } })
  if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found', requestId: requestId(res) })
  if (meeting.recapApprovedAt) return res.status(409).json({ success: false, message: 'A recap has already been approved for this meeting', requestId: requestId(res) })
  const participantIds = new Set(meeting.participants.map(item => item.userId)); const users = new Map(meeting.participants.map(item => [item.user.name.toLowerCase(), item.userId]))
  const actions = recap.actionItems.map(item => ({ ...item, ownerId: item.suggestedOwner ? users.get(item.suggestedOwner.toLowerCase()) : null }))
  if (actions.some(item => item.suggestedOwner && (!item.ownerId || !participantIds.has(item.ownerId)))) return res.status(400).json({ success: false, message: 'Suggested owners must match a meeting participant', requestId: requestId(res) })
  const saved = await prisma.$transaction(async tx => {
    const updated = await tx.meeting.update({ where: { id }, data: { summary: recap.summary, recapApprovedAt: new Date() } })
    const decisions = await tx.decision.createManyAndReturn({ data: recap.decisions.map(item => ({ meetingId: id, description: item.description, supportingQuote: item.supportingQuote ?? null })) })
    const actionItems = await Promise.all(actions.map(async item => { const task = await tx.actionItem.create({ data: { title: item.title, description: item.description, ownerId: item.ownerId, originMeetingId: id, dueDate: item.dueDate ? new Date(item.dueDate) : null, supportingQuote: item.supportingQuote ?? null, meetings: { create: { meetingId: id } }, history: { create: { changedById: res.locals.user.id, eventType: 'CREATED_FROM_APPROVED_RECAP', newValue: { title: item.title, ownerId: item.ownerId, dueDate: item.dueDate ?? null }, note: item.supportingQuote ?? null } } } }); return task }))
    return { meeting: updated, decisions, actionItems }
  })
  logger.info('RECAP_APPROVED', { requestId: requestId(res), meetingId: id, decisions: saved.decisions.length, actionItems: saved.actionItems.length })
  res.json({ success: true, message: 'Recap approved and saved', data: saved, requestId: requestId(res) })
})
