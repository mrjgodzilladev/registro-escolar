import Fastify from 'fastify'
import { readFileSync, readdirSync } from 'node:fs'
import { openDatabase } from './db.ts'
import { registerAuth } from './auth.ts'
import { registerSchool } from './school.ts'
import { registerIncidents } from './incidents.ts'
import { Fault } from './security.ts'

type Options = { path: string; origin: string; idle?: number; maximum?: number; clock?: () => number; proxy?: boolean; web?: boolean }
export function makeApp(options: Options) {
  const app = Fastify({ bodyLimit: 16384, trustProxy: options.proxy ? ['127.0.0.1', '::1'] : false })
  const store = openDatabase(options.path)
  app.addHook('onClose', async () => store.db.close())
  app.addHook('onRequest', async (_request, reply) => {
    reply.headers({
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    })
    if (options.origin.startsWith('https:')) reply.header('Strict-Transport-Security', 'max-age=31536000')
  })
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof Fault) return reply.code(error.status).send({ error: error.message })
    const status = typeof error === 'object' && error && 'statusCode' in error ? Number(error.statusCode) : 500
    return reply.code(status >= 400 && status < 500 ? status : 500).send({
      error: status < 500 ? 'Confira a solicitação e tente novamente.' : 'Não foi possível concluir. Tente novamente.',
    })
  })
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'Página não encontrada.' }))
  app.get('/health', () => {
    store.one('SELECT name FROM migrations LIMIT 1')
    return { ok: true }
  })
  const auth = registerAuth(app, store, {
    origin: options.origin, idle: options.idle ?? 30 * 60000, maximum: options.maximum ?? 10 * 3600000, clock: options.clock ?? Date.now,
  })
  registerSchool(app, store, auth)
  registerIncidents(app, store, auth)

  if (options.web) {
    const root = new URL('../web/dist/', import.meta.url)
    const html = readFileSync(new URL('index.html', root))
    const icon = readFileSync(new URL('marca.svg', root))
    app.get('/', (_request, reply) => reply.type('text/html; charset=utf-8').send(html))
    app.get('/marca.svg', (_request, reply) => reply.type('image/svg+xml').send(icon))
    for (const file of readdirSync(new URL('assets/', root))) {
      if (!/^[\w.-]+\.(js|css)$/.test(file)) continue
      const body = readFileSync(new URL('assets/' + file, root))
      app.get('/assets/' + file, (_request, reply) => reply
        .header('Cache-Control', 'public, max-age=31536000, immutable')
        .type(file.endsWith('.css') ? 'text/css' : 'text/javascript').send(body))
    }
  }
  return { app, store }
}
