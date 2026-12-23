import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>

/** Stored as salt:key, both in hex. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`
}

export async function verifyPassword(password: string, stored: string) {
  const [salt = '', key = ''] = stored.split(':')
  const expected = Buffer.from(key, 'hex')
  if (expected.length !== 64) return false
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'hex'), 64), expected)
}

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/** Returns one cookie's value from a Cookie header. */
export function readCookie(header: string | undefined, name: string) {
  return header?.split(';').map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1)
}

/** For resets: 12 random characters. */
export const temporaryPassword = () => randomBytes(9).toString('base64url')
