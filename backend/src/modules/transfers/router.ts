import { Router, type Response } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/database.js'
import { logger } from '../../utils/logger.js'
import { canHandOverTask, ownsDocument } from './rules.js'

export const transferRouter = Router()

const person = { select: { id: true, name: true } } as const
const include = {
  fromUser: person,
  toUser: person,
  items: { include: { actionItem: { select: { id: true, title: true, description: true, status: true, originMeeting: { select: { id: true, title: true } } } } } },
  knowledge: { include: { entry: { include: { sources: { include: { document: { select: { id: true, title: true } } } } } } } },
} as const

const createSchema = z.object({
  fromUserId: z.string().cuid(),
  toUserId: z.string().cuid(),
  note: z.string().trim().max(4000).default(''),
  actionItemIds: z.array(z.string().cuid()).max(500).default([]).transform(ids => [...new Set(ids)]),
  documentIds: z.array(z.string().cuid()).max(500).default([]).transform(ids => [...new Set(ids)]),
})

const fail = (res: Response, status: number, message: string) =>
  res.status(status).json({ success: false, message, requestId: res.locals.requestId })
const stale = () => Object.assign(new Error('Some of this work has changed. Reload the page and try again.'), { statusCode: 409 })

transferRouter.get('/', async (_req, res) => {
  const transfers = await prisma.workTransfer.findMany({ include, orderBy: { createdAt: 'desc' } })
  res.json({ success: true, data: transfers, requestId: res.locals.requestId })
})

transferRouter.post('/', async (req, res) => {
  const { fromUserId, toUserId, note, actionItemIds, documentIds } = createSchema.parse(req.body)
  if (fromUserId !== res.locals.user.id && !res.locals.user.isAdmin) return fail(res, 403, 'Only an admin can hand over someone else’s work')
  if (fromUserId === toUserId) return fail(res, 400, 'Choose two different people')
  if (!actionItemIds.length && !documentIds.length) return fail(res, 400, 'Choose at least one task or document')
  const [from, to] = await Promise.all([fromUserId, toUserId].map(id => prisma.user.findUnique({ where: { id }, select: { id: true, name: true } })))
  if (!from || !to) return fail(res, 404, 'Person not found')

  const transfer = await prisma.$transaction(async tx => {
    const tasks = await tx.actionItem.findMany({ where: { id: { in: actionItemIds } } })
    const documents = await tx.knowledgeDocument.findMany({ where: { id: { in: documentIds } }, select: { id: true, ownerId: true, contributorName: true } })
    if (tasks.length !== actionItemIds.length || !tasks.every(task => canHandOverTask(task, from.id))) throw stale()
    if (documents.length !== documentIds.length || !documents.every(document => ownsDocument(document, from))) throw stale()

    // The owner condition is repeated in the write, so two handovers at once cannot both succeed.
    const moved = await tx.actionItem.updateMany({ where: { id: { in: actionItemIds }, ownerId: from.id, status: { not: 'COMPLETED' } }, data: { ownerId: to.id } })
    if (moved.count !== actionItemIds.length) throw stale()
    await tx.actionItemHistory.createMany({ data: actionItemIds.map(actionItemId => ({ actionItemId, eventType: 'TRANSFERRED', previousValue: { ownerId: from.id }, newValue: { ownerId: to.id }, changedById: res.locals.user.id, note: note || null })) })
    // Ownership moves; the contributor name stays, so the original author is still shown.
    await tx.knowledgeDocument.updateMany({ where: { id: { in: documentIds } }, data: { ownerId: to.id } })

    return tx.workTransfer.create({
      data: {
        fromUserId: from.id,
        toUserId: to.id,
        note: note || null,
        items: { create: actionItemIds.map(actionItemId => ({ actionItemId })) },
        knowledge: documentIds.length
          ? { create: { entry: { create: { title: `Handover from ${from.name} to ${to.name}`, content: note, createdById: res.locals.user.id, sources: { create: documentIds.map(documentId => ({ documentId })) } } } } }
          : undefined,
      },
      include,
    })
  })
  logger.info('WORK_TRANSFERRED', { requestId: res.locals.requestId, transferId: transfer.id, tasks: actionItemIds.length, documents: documentIds.length })
  res.status(201).json({ success: true, data: transfer, requestId: res.locals.requestId })
})
