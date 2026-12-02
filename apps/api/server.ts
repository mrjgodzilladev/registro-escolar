import { makeApp } from './app.ts'

process.umask(0o077)
const port = number('PORT', 3000, 65535)
const origin = process.env.APP_ORIGIN ?? `http://localhost:${port}`
const url = new URL(origin)
if (url.origin !== origin || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && process.env.NODE_ENV !== 'production'))) {
  throw new Error('Configure APP_ORIGIN com a origem HTTPS em produção.')
}
const idle = number('SESSION_IDLE_MIN', 30, 1440)
const maximum = number('SESSION_MAX_MIN', 600, 10080)
if (idle > maximum) throw new Error('SESSION_IDLE_MIN deve ser menor ou igual a SESSION_MAX_MIN.')
const { app } = makeApp({
  path: process.env.DB_PATH ?? 'data/registro.sqlite', origin, web: true,
  idle: idle * 60000, maximum: maximum * 60000, proxy: process.env.TRUST_LOOPBACK_PROXY === '1',
})
await app.listen({ host: process.env.HOST ?? '127.0.0.1', port })
console.info('Registro Escolar disponível em ' + origin)
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close() })
function number(key: string, fallback: number, max: number) {
  const value = Number(process.env[key] ?? fallback)
  if (!Number.isInteger(value) || value < 1 || value > max) throw new Error('Configuração inválida: ' + key)
  return value
}
