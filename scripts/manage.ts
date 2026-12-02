import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { openDatabase } from '../apps/api/db.ts'
import { hashPassword, secret, temporaryPasswordLifetime, validLogin } from '../apps/api/security.ts'
import { dbPath } from './paths.ts'

process.umask(0o077)
const [first, ...args] = process.argv.slice(2)
const recovery = first === '--recover'
const login = recovery ? args[0] : first
const name = args.join(' ').trim()
if (!login || !validLogin(login) || (recovery ? args.length !== 1 : !name || name.length > 100)) {
  throw new Error('Uso: npm run admin -- USUARIO NOME | npm run admin -- --recover USUARIO')
}
const path = dbPath()
if (recovery && !existsSync(path)) throw new Error('Banco de origem não encontrado.')
const password = secret()
const hash = await hashPassword(password)
const expiration = Date.now() + temporaryPasswordLifetime
const store = openDatabase(path)
try {
  store.transaction(() => {
    if (recovery) {
      const account = store.one<{ id: string }>("SELECT id FROM users WHERE login=? AND active=1 AND role='admin'", login)
      if (!account) throw new Error('Administrador ativo não encontrado.')
      store.run('UPDATE users SET password=?,must_change=1,temporary_until=? WHERE id=?', hash, expiration, account.id)
      store.run('DELETE FROM sessions WHERE user_id=?', account.id)
      store.audit(null, 'account.local_recovery', account.id)
    } else {
      if (store.one('SELECT id FROM users LIMIT 1')) throw new Error('A inicialização exige um banco sem contas.')
      const id = randomUUID()
      store.run("INSERT INTO users(id,login,name,role,password,temporary_until) VALUES (?,?,?,'admin',?,?)", id, login, name, hash, expiration)
      store.audit(null, 'account.bootstrap', id)
    }
  })
  console.info('Senha provisória válida por 24 horas, exibida uma vez: ' + password)
} finally { store.db.close() }
