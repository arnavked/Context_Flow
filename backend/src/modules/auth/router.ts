import { randomBytes } from 'node:crypto'
import { Router, type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/database.js'
import { env } from '../../config/env.js'
import { logger } from '../../utils/logger.js'
import { hashPassword, readCookie, sha256, temporaryPassword, verifyPassword } from './password.js'

const COOKIE = 'cf_session'
const SESSION_MS = 7 * 24 * 60 * 60 * 1000
const publicUser = { id: true, name: true, email: true, role: true, isAdmin: true } as const

const email = z.string().trim().toLowerCase().pipe(z.email().max(200))
const registerSchema = z.object({ name: z.string().trim().min(1).max(120), email, password: z.string().min(8, 'Use at least 8 characters').max(200), signupCode: z.string().max(200).optional() })
const loginSchema = z.object({ email, password: z.string().min(1).max(200) })
const profileSchema = z.object({ name: z.string().trim().min(1).max(120), role: z.string().trim().min(1).max(80) })
const passwordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(8, 'Use at least 8 characters').max(200) })

const fail = (res: Response, status: number, message: string) =>
  res.status(status).json({ success: false, message, requestId: res.locals.requestId })

// shortcut: failed attempts are counted in memory; use a shared store if the API ever runs as more than one process.
const failures = new Map<string, { count: number; until: number }>()
const blocked = (key: string) => { const entry = failures.get(key); return !!entry && entry.until > Date.now() && entry.count >= 10 }
const recordFailure = (key: string) => {
  const entry = failures.get(key)
  if (entry && entry.until > Date.now()) entry.count += 1
  else failures.set(key, { count: 1, until: Date.now() + 15 * 60 * 1000 })
}

const cookieOptions = (req: Request) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/api' }) as const

async function startSession(req: Request, res: Response, userId: string) {
  const token = randomBytes(32).toString('hex')
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } })
  await prisma.session.create({ data: { tokenHash: sha256(token), userId, expiresAt: new Date(Date.now() + SESSION_MS) } })
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_MS })
}

/** Rejects the request unless it carries a live session, and puts the signed-in user on res.locals.user. */
export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const token = readCookie(req.header('cookie'), COOKIE)
  const session = token ? await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { select: publicUser } } }) : null
  if (!session || session.expiresAt < new Date()) return fail(res, 401, 'Sign in to continue')
  res.locals.user = session.user
  next()
}

/** Use after requireUser. */
export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if (!res.locals.user.isAdmin) return fail(res, 403, 'Only an admin can do this')
  next()
}

export const authRouter = Router()

authRouter.post('/register', async (req, res) => {
  const data = registerSchema.parse(req.body)
  // The first account needs no code and is the admin. After that, people join with SIGNUP_CODE.
  const first = !(await prisma.user.count({ where: { passwordHash: { not: null } } }))
  if (!first) {
    if (blocked('signup-code')) return fail(res, 429, 'Too many attempts. Try again in 15 minutes.')
    if (!env.SIGNUP_CODE) return fail(res, 403, 'Sign-up is closed. Ask your administrator to set SIGNUP_CODE.')
    if (sha256(data.signupCode ?? '') !== sha256(env.SIGNUP_CODE)) { recordFailure('signup-code'); return fail(res, 403, 'The sign-up code is not correct') }
  }
  if (await prisma.user.findUnique({ where: { email: data.email } })) return fail(res, 409, 'An account with this email already exists')
  const account = { name: data.name, email: data.email, role: 'Member', isAdmin: first, passwordHash: await hashPassword(data.password) }
  // Someone already named in meetings keeps their tasks: their placeholder record becomes the account.
  const placeholders = await prisma.user.findMany({ where: { passwordHash: null, email: { endsWith: '@participant.invalid' } }, select: { id: true, name: true } })
  const placeholder = placeholders.find(person => person.name.toLowerCase() === data.name.toLowerCase())
  const user = placeholder
    ? await prisma.user.update({ where: { id: placeholder.id }, data: account, select: publicUser })
    : await prisma.user.create({ data: account, select: publicUser })
  await startSession(req, res, user.id)
  logger.info('USER_REGISTERED', { requestId: res.locals.requestId, userId: user.id })
  res.status(201).json({ success: true, data: user, requestId: res.locals.requestId })
})

authRouter.post('/login', async (req, res) => {
  const data = loginSchema.parse(req.body)
  if (blocked(data.email)) return fail(res, 429, 'Too many attempts. Try again in 15 minutes.')
  const user = await prisma.user.findUnique({ where: { email: data.email }, omit: { passwordHash: false } })
  // Hash even when there is no account, so response time does not reveal which emails exist.
  const valid = user?.passwordHash ? await verifyPassword(data.password, user.passwordHash) : (await hashPassword(data.password), false)
  if (!user || !valid) { recordFailure(data.email); return fail(res, 401, 'Email or password is not correct') }
  failures.delete(data.email)
  await startSession(req, res, user.id)
  res.json({ success: true, data: { id: user.id, name: user.name, email: user.email, role: user.role, isAdmin: user.isAdmin }, requestId: res.locals.requestId })
})

authRouter.post('/logout', async (req, res) => {
  const token = readCookie(req.header('cookie'), COOKIE)
  if (token) await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } })
  res.clearCookie(COOKIE, cookieOptions(req))
  res.json({ success: true, requestId: res.locals.requestId })
})

authRouter.patch('/me', requireUser, async (req, res) => {
  const data = profileSchema.parse(req.body)
  // Meeting and recap owners are matched by name, so two accounts must not share one.
  const accounts = await prisma.user.findMany({ where: { passwordHash: { not: null }, id: { not: res.locals.user.id } }, select: { name: true } })
  if (accounts.some(account => account.name.toLowerCase() === data.name.toLowerCase())) return fail(res, 409, 'Someone else already uses this name')
  const user = await prisma.user.update({ where: { id: res.locals.user.id }, data, select: publicUser })
  res.json({ success: true, data: user, requestId: res.locals.requestId })
})

authRouter.post('/password', requireUser, async (req, res) => {
  const data = passwordSchema.parse(req.body)
  const id: string = res.locals.user.id
  const key = `password:${id}`
  if (blocked(key)) return fail(res, 429, 'Too many attempts. Try again in 15 minutes.')
  const user = await prisma.user.findUniqueOrThrow({ where: { id }, omit: { passwordHash: false } })
  // 400, not 401: the app treats 401 as "signed out".
  if (!user.passwordHash || !(await verifyPassword(data.currentPassword, user.passwordHash))) { recordFailure(key); return fail(res, 400, 'Your current password is not correct') }
  failures.delete(key)
  await prisma.user.update({ where: { id }, data: { passwordHash: await hashPassword(data.newPassword) } })
  // Every other session ends; this browser gets a fresh one.
  await prisma.session.deleteMany({ where: { userId: id } })
  await startSession(req, res, id)
  logger.info('PASSWORD_CHANGED', { requestId: res.locals.requestId, userId: id })
  res.json({ success: true, requestId: res.locals.requestId })
})

authRouter.get('/me', requireUser, (_req, res) => {
  res.json({ success: true, data: res.locals.user, requestId: res.locals.requestId })
})

// Admins manage other people's access, never their own, so there is always at least one admin left.
const otherAccount = async (req: Request, res: Response) => {
  const id = z.string().cuid().parse(req.params.id)
  if (id === res.locals.user.id) { fail(res, 400, 'Another admin has to change your own account'); return null }
  const user = await prisma.user.findFirst({ where: { id, passwordHash: { not: null } }, select: publicUser })
  if (!user) fail(res, 404, 'Account not found')
  return user
}

authRouter.get('/users', requireUser, requireAdmin, async (_req, res) => {
  const data = await prisma.user.findMany({ where: { passwordHash: { not: null } }, select: publicUser, orderBy: { name: 'asc' } })
  res.json({ success: true, data, requestId: res.locals.requestId })
})

authRouter.patch('/users/:id', requireUser, requireAdmin, async (req, res) => {
  const { isAdmin } = z.object({ isAdmin: z.boolean() }).parse(req.body)
  const user = await otherAccount(req, res)
  if (!user) return
  await prisma.user.update({ where: { id: user.id }, data: { isAdmin } })
  logger.info('ADMIN_CHANGED', { requestId: res.locals.requestId, userId: user.id, isAdmin, by: res.locals.user.id })
  res.json({ success: true, requestId: res.locals.requestId })
})

// No email service: the admin passes the temporary password on, and the person changes it in Settings.
authRouter.post('/users/:id/reset-password', requireUser, requireAdmin, async (req, res) => {
  const user = await otherAccount(req, res)
  if (!user) return
  const password = temporaryPassword()
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } })
  await prisma.session.deleteMany({ where: { userId: user.id } })
  failures.delete(user.email)
  logger.info('PASSWORD_RESET', { requestId: res.locals.requestId, userId: user.id, by: res.locals.user.id })
  res.json({ success: true, data: { password }, requestId: res.locals.requestId })
})
