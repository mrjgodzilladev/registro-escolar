import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { openDatabase, now } from '../apps/api/db.ts'
import { digest, hashPassword, secret } from '../apps/api/security.ts'
import { demoRoot } from './paths.ts'
import { makeApp } from '../apps/api/app.ts'

process.umask(0o077)
const directory = mkdtempSync(demoRoot)
const path = join(directory, 'demo.sqlite')
const users = [
  ['professor', 'Professor Exemplo', 'teacher'], ['secretaria', 'Secretaria Exemplo', 'office'],
  ['direcao', 'Direção Exemplo', 'director'], ['admin', 'Admin Exemplo', 'admin'],
] as const
const credentials = await Promise.all(users.map(async ([login, name, role]) => {
  const password = secret()
  return { id: randomUUID(), login, name, role, password, hash: await hashPassword(password) }
}))
const store = openDatabase(path)
store.transaction(() => {
  for (const user of credentials) {
    store.run('INSERT INTO users(id,login,name,role,password,must_change) VALUES (?,?,?,?,?,0)', user.id, user.login, user.name, user.role, user.hash)
  }
  const classId = randomUUID()
  store.run("INSERT INTO classes(id,name,grade,shift,year) VALUES (?,'7º A','7º ano','Manhã',?)", classId, new Date().getFullYear())
  store.run('INSERT INTO links VALUES (?,?)', credentials[0].id, classId)
  const examples = [
    ['Estudante Exemplo A', 'convivencia', 'registered', 'Dois alunos pediram ajuda para organizar os turnos de fala durante a atividade.'],
    ['Estudante Exemplo B', 'material', 'following', 'O estudante solicitou material para concluir a atividade em grupo.'],
    ['Estudante Exemplo C', 'atraso', 'closed', 'A chegada à sala ocorreu após o início da primeira atividade.'],
  ] as const
  for (let i = 0; i < examples.length; i++) {
    const [name, category, state, facts] = examples[i]
    const student = randomUUID()
    const enrollment = randomUUID()
    const date = new Date(Date.now() - (i + 1) * 86400000).toISOString()
    store.run('INSERT INTO students(id,name,code) VALUES (?,?,?)', student, name, 'FICTICIO-' + (i + 1))
    store.run('INSERT INTO enrollments(id,student,class_id,started) VALUES (?,?,?,?)', enrollment, student, classId, date)
    store.run(`INSERT INTO incidents(id,request_key,request_hash,student,class_id,enrollment,author,category,happened,created,facts,state,closed_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, randomUUID(), randomUUID(), digest(facts), student, classId, enrollment, credentials[0].id, category, date, date, facts, state, state === 'closed' ? date : null)
  }
})
store.db.close()
const port = Number(process.argv[2] ?? '3000')
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Use uma porta de 1024 a 65535.')
const origin = 'http://localhost:' + port
const { app } = makeApp({ path, origin, web: true })
const credentialPath = join(directory, 'acesso.txt')
writeFileSync(credentialPath, credentials.map(user => user.login + ' ' + user.password).join('\n') + '\n', { mode: 0o600 })
await app.listen({ host: '127.0.0.1', port })
console.info(origin + '\nCredenciais fictícias: ' + credentialPath + '\nDiretório descartável: ' + directory)
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close() })
