import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to connect ContextFlow to PostgreSQL.')
}

const adapter = new PrismaPg({ connectionString: databaseUrl })
export const prisma = new PrismaClient({ adapter, omit: { user: { passwordHash: true } } })
