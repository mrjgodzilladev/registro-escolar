import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
export const digest = (text: string) => createHash('sha256').update(text).digest('hex')
export const secret = () => randomBytes(32).toString('base64url')
export async function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 2, maxmem: 48 * 1024 ** 2 }, (error, derived) => {
      if (error) reject(error)
      else resolve(derived)
    })
  })
  return salt + ':' + key.toString('hex')
}
export async function verifyPassword(password: string, stored: string) {
  const computed = await hashPassword(password, stored.split(':')[0])
  return timingSafeEqual(Buffer.from(computed), Buffer.from(stored))
}
export const dummyHash = '0'.repeat(32) + ':' + '0'.repeat(128)
export const temporaryPasswordLifetime = 24 * 60 * 60 * 1000
export const validPassword = (value: string) => value.length >= 14 && value.length <= 128 && /\S/.test(value)
export const validLogin = (value: string) => /^[a-z0-9][a-z0-9._-]{2,63}$/.test(value)
export function csvCell(value: string) {
  const safe = /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/u.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export class Fault extends Error {
  readonly status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}
export function check(condition: unknown, status: number, message: string): asserts condition {
  if (!condition) throw new Fault(status, message)
}
export function fields(input: unknown, ...allowed: string[]) {
  check(input && typeof input === 'object' && !Array.isArray(input), 400, 'Preencha os campos solicitados.')
  const data = input as Record<string, unknown>
  check(Object.keys(data).every(key => allowed.includes(key)), 400, 'Há campos desconhecidos.')
  return data
}
export function string(value: unknown, max: number, min = 1) {
  check(typeof value === 'string', 400, 'Confira os campos de texto.')
  const cleaned = value.trim()
  check(cleaned.length >= min && cleaned.length <= max && !cleaned.includes('\0'), 400, 'Confira o tamanho dos campos.')
  return cleaned
}
export function integer(value: unknown, min: number, max: number) {
  check(typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max, 400, 'Confira os campos numéricos.')
  return value
}
export function flag(value: unknown) {
  check(typeof value === 'boolean', 400, 'Confira os campos de seleção.')
  return Number(value)
}
