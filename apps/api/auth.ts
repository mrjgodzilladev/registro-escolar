import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { allowed, roles, type Permission, type Role } from '../../packages/shared/domain.ts'
import type { Store } from './db.ts'
import { check, digest, dummyHash, fields, flag, hashPassword, secret, string, temporaryPasswordLifetime, validLogin, validPassword, verifyPassword } from './security.ts'
import { randomUUID } from 'node:crypto'

export type User = { id: string; login: string; name: string; role: Role; active: number; must_change: number }
type Session = User & { created: number; seen: number }
type AuthOptions = { origin: string; idle: number; maximum: number; clock: () => number }

export function registerAuth(app: FastifyInstance, store: Store, options: AuthOptions) {
  const cookieName = options.origin.startsWith('https:') ? '__Host-registro' : 'registro'
  function cookie(reply: FastifyReply, token: string, expires = '') {
    reply.header('Set-Cookie', `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict${cookieName.startsWith('__Host-') ? '; Secure' : ''}${expires}`)
  }
  function token(request: FastifyRequest) {
    return request.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1) ?? ''
  }
  function session(request: FastifyRequest, permission?: Permission, allowChange = false): User {
    const raw = token(request)
    const key = digest(raw)
    const now = options.clock()
    const user = /^[\w-]{43}$/.test(raw) && store.one<Session>(
      'SELECT u.id,u.login,u.name,u.role,u.active,u.must_change,s.created,s.seen FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?', key,
    )
    check(user && user.active && now - user.seen < options.idle && now - user.created < options.maximum, 401, 'Sua sessão expirou. Entre novamente.')
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      check(request.headers['x-csrf-token'] === digest('csrf:' + raw), 403, 'Atualize a página e tente novamente.')
    }
    check(allowChange || !user.must_change, 403, 'Defina uma nova senha para continuar.')
    check(!permission || allowed(user.role, permission), 403, 'Você não tem acesso a esta ação.')
    if (now - user.seen >= Math.min(30000, options.idle / 4)) store.run('UPDATE sessions SET seen=? WHERE token=?', now, key)
    return { id: user.id, login: user.login, name: user.name, role: user.role, active: user.active, must_change: user.must_change }
  }

  app.addHook('onRequest', async request => {
    if (request.method === 'GET' || request.method === 'HEAD') return
    check(request.headers.origin === options.origin && request.headers['content-type']?.split(';')[0] === 'application/json', 403, 'Origem da solicitação inválida.')
  })

  const attempts = new Map<string, number>()
  let resetAt = 0
  let checking = 0
  app.post('/api/login', async (request, reply) => {
    const time = options.clock()
    if (resetAt <= time) {
      attempts.clear()
      resetAt = time + 60000
    }
    function limit(key: string, maximum: number) {
      const count = attempts.get(key) ?? 0
      if (count >= maximum || (!attempts.has(key) && attempts.size >= 4096)) {
        reply.header('Retry-After', Math.ceil((resetAt - time) / 1000).toString())
        check(false, 429, 'Muitas tentativas. Aguarde um minuto.')
      }
      attempts.set(key, count + 1)
    }
    limit('ip:' + request.ip, 120)
    const body = fields(request.body, 'login', 'password')
    const login = string(body.login, 64).toLowerCase()
    const password = body.password
    check(typeof password === 'string' && password.length <= 128 && validLogin(login), 400, 'Confira os dados de acesso.')
    limit('login:' + login, 8)
    check(checking < 8, 429, 'Muitas tentativas simultâneas. Tente novamente.')
    const account = store.one<User & { password: string; temporary_until: number | null }>('SELECT * FROM users WHERE login=?', login)
    checking++
    let verified = false
    try { verified = await verifyPassword(password, account?.password ?? dummyHash) }
    finally { checking-- }
    check(verified && account?.active && (!account.must_change || (account.temporary_until ?? 0) > time), 401, 'Usuário ou senha inválidos.')
    const raw = secret()
    store.transaction(() => {
      check(store.one('SELECT id FROM users WHERE id=? AND active=1 AND password=? AND role=?', account.id, account.password, account.role), 401, 'Usuário ou senha inválidos.')
      store.run('DELETE FROM sessions WHERE created<=? OR seen<=?', time - options.maximum, time - options.idle)
      store.run('INSERT INTO sessions VALUES (?,?,?,?)', digest(raw), account.id, time, time)
    })
    cookie(reply, raw)
    return { ok: true }
  })
  app.get('/api/me', request => ({ user: session(request, undefined, true), csrf: digest('csrf:' + token(request)) }))
  app.post('/api/logout', (request, reply) => {
    session(request, undefined, true)
    store.run('DELETE FROM sessions WHERE token=?', digest(token(request)))
    cookie(reply, '', '; Max-Age=0')
    return { ok: true }
  })
  app.post('/api/password', async (request, reply) => {
    const user = session(request, undefined, true)
    const body = fields(request.body, 'current', 'password')
    check(typeof body.current === 'string' && body.current.length <= 128 && typeof body.password === 'string' && validPassword(body.password) && body.password !== body.current, 400, 'Use uma nova senha com 14 a 128 caracteres.')
    const old = store.one<{ password: string }>('SELECT password FROM users WHERE id=?', user.id)!
    check(await verifyPassword(body.current, old.password), 400, 'A senha atual está incorreta.')
    const hash = await hashPassword(body.password)
    session(request, undefined, true)
    store.transaction(() => {
      check(store.run('UPDATE users SET password=?,must_change=0,temporary_until=NULL WHERE id=? AND password=?', hash, user.id, old.password).changes, 409, 'O acesso mudou. Entre novamente.')
      store.run('DELETE FROM sessions WHERE user_id=?', user.id)
      store.audit(user.id, 'password.changed')
    })
    cookie(reply, '', '; Max-Age=0')
    return { ok: true }
  })

  app.get('/api/accounts', request => {
    session(request, 'accounts')
    return store.all<User>('SELECT id,name,login,role,active,must_change FROM users ORDER BY name,id LIMIT 51 OFFSET ?', offset(request))
  })
  app.post('/api/accounts', async (request, reply) => {
    session(request, 'accounts')
    const body = fields(request.body, 'name', 'login', 'role')
    const name = string(body.name, 100)
    const login = string(body.login, 64).toLowerCase()
    const role = string(body.role, 20)
    check(validLogin(login) && Object.hasOwn(roles, role), 400, 'Confira o usuário e o cargo.')
    const password = secret()
    const hash = await hashPassword(password)
    const actor = session(request, 'accounts')
    const id = randomUUID()
    store.transaction(() => {
      check(!store.one('SELECT id FROM users WHERE login=?', login), 409, 'Esse usuário já existe.')
      store.run('INSERT INTO users(id,name,login,role,password,temporary_until) VALUES (?,?,?,?,?,?)', id, name, login, role, hash, options.clock() + temporaryPasswordLifetime)
      store.audit(actor.id, 'account.created', id)
    })
    return reply.code(201).send({ id, password })
  })
  app.patch<{ Params: { id: string } }>('/api/accounts/:id', async request => {
    const actor = session(request, 'accounts')
    const { id } = request.params
    const body = fields(request.body, 'active', 'role', 'action')
    check(id !== actor.id, 409, 'Peça a outro administrador para alterar a sua conta.')
    const action = string(body.action, 12)
    check(['update', 'reset', 'revoke'].includes(action), 400, 'Ação de conta inválida.')
    const password = action === 'reset' ? secret() : undefined
    const hash = password && await hashPassword(password)
    session(request, 'accounts')
    store.transaction(() => {
      const target = store.one<User>('SELECT id,role,active FROM users WHERE id=?', id)
      check(target, 404, 'Conta não encontrada.')
      if (action === 'update') {
        const role = string(body.role, 20)
        const active = flag(body.active)
        check(Object.hasOwn(roles, role), 400, 'Cargo inválido.')
        if (role !== 'teacher') store.run('DELETE FROM links WHERE teacher=?', id)
        store.run('UPDATE users SET role=?,active=? WHERE id=?', role, active, id)
      }
      if (hash) store.run('UPDATE users SET password=?,must_change=1,temporary_until=? WHERE id=?', hash, options.clock() + temporaryPasswordLifetime, id)
      store.run('DELETE FROM sessions WHERE user_id=?', id)
      store.audit(actor.id, 'account.' + action, id)
    })
    return { ok: true, password }
  })
  return session
}
export type Authenticate = ReturnType<typeof registerAuth>
export function offset(request: FastifyRequest) {
  const raw = (request.query as Record<string, unknown>).page ?? '1'
  check(typeof raw === 'string' && /^\d{1,5}$/.test(raw) && Number(raw) > 0, 400, 'Página inválida.')
  return (Number(raw) - 1) * 50
}
