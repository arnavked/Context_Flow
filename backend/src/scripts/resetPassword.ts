// Last resort when no admin can sign in: npm run reset-password -- someone@example.com
// Sets a temporary password, makes the account an admin and signs it out everywhere.
import { prisma } from '../config/database.js'
import { hashPassword, temporaryPassword } from '../modules/auth/password.js'

const email = process.argv[2]?.trim().toLowerCase()
const user = email ? await prisma.user.findFirst({ where: { email, passwordHash: { not: null } } }) : null
if (!user) {
  console.error(email ? `No account uses ${email}` : 'Usage: npm run reset-password -- someone@example.com')
  process.exitCode = 1
} else {
  const password = temporaryPassword()
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password), isAdmin: true } })
  await prisma.session.deleteMany({ where: { userId: user.id } })
  console.log(`Temporary password for ${email}: ${password}`)
}
await prisma.$disconnect()
