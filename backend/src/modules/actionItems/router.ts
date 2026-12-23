import { Router, type Response } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/database.js'
import { logger } from '../../utils/logger.js'
import { diff } from './changes.js'

export const actionItemRouter = Router()

const include = {
  owner: true,
  originMeeting: { select: { id: true, title: true } },
  meetings: { select: { meetingId: true } },
  history: { orderBy: { createdAt: 'desc' }, include: { changedBy: { select: { name: true } } } },
} as const

const patchSchema = z.strictObject({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  ownerId: z.string().nullable().optional(),
  dueDate: z.iso.date().nullable().optional(),
  outcome: z.string().trim().max(2000).nullable().optional(),
})

const fail = (res: Response, status: number, message: string) =>
  res.status(status).json({ success: false, message, requestId: res.locals.requestId })

actionItemRouter.get('/', async (_req, res) => {
  const items = await prisma.actionItem.findMany({ include, orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }] })
  res.json({ success: true, data: items, requestId: res.locals.requestId })
})

actionItemRouter.patch('/:id', async (req, res) => {
  const id = z.string().cuid().parse(req.params.id)
  const { dueDate, ...rest } = patchSchema.parse(req.body)
  const patch = { ...rest, dueDate: dueDate ? new Date(dueDate) : dueDate }
  const current = await prisma.actionItem.findUnique({ where: { id } })
  if (!current) return fail(res, 404, 'Action item not found')
  if (patch.ownerId && !(await prisma.user.findUnique({ where: { id: patch.ownerId } }))) return fail(res, 400, 'Owner not found')
  const { previous, next } = diff(current, patch)
  // A nested write runs in one transaction, so the change and its history entry are saved together.
  const item = Object.keys(next).length
    ? await prisma.actionItem.update({ where: { id }, data: { ...patch, history: { create: { changedById: res.locals.user.id, eventType: 'UPDATED', previousValue: previous, newValue: next } } }, include })
    : await prisma.actionItem.findUniqueOrThrow({ where: { id }, include })
  logger.info('ACTION_ITEM_UPDATED', { requestId: res.locals.requestId, actionItemId: id, fields: Object.keys(next) })
  res.json({ success: true, data: item, requestId: res.locals.requestId })
})

actionItemRouter.post('/:id/meetings', async (req, res) => {
  const id = z.string().cuid().parse(req.params.id)
  const { meetingId } = z.object({ meetingId: z.string().cuid() }).parse(req.body)
  const [current, meeting] = await Promise.all([
    prisma.actionItem.findUnique({ where: { id }, include: { meetings: true } }),
    prisma.meeting.findUnique({ where: { id: meetingId } }),
  ])
  if (!current) return fail(res, 404, 'Action item not found')
  if (!meeting) return fail(res, 404, 'Meeting not found')
  if (current.status === 'COMPLETED') return fail(res, 409, 'Completed tasks cannot be carried forward')
  if (current.meetings.some(link => link.meetingId === meetingId)) return fail(res, 409, 'This task is already on that meeting')
  const item = await prisma.actionItem.update({
    where: { id },
    data: { meetings: { create: { meetingId, relationshipType: 'CARRIED_FORWARD' } }, history: { create: { changedById: res.locals.user.id, eventType: 'CARRIED_FORWARD', newValue: { meetingId, meetingTitle: meeting.title } } } },
    include,
  })
  logger.info('ACTION_ITEM_CARRIED_FORWARD', { requestId: res.locals.requestId, actionItemId: id, meetingId })
  res.json({ success: true, data: item, requestId: res.locals.requestId })
})
