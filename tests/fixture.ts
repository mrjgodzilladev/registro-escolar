import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { makeApp } from '../apps/api/app.ts'
import { hashPassword } from '../apps/api/security.ts'

export const origin = 'http://localhost:3000'
export const password = 'Frase fictícia com bastante espaço 123!'
export const sample = { happened: '2025-02-03T12:00:00.000Z', facts: 'O estudante pediu outro lápis durante a atividade.', category: 'material' }

export async function fixture(options: Partial<Parameters<typeof makeApp>[0]> = {}) {
  const instance = makeApp({ path: ':memory:', origin, ...options })
  const { app, store } = instance
  const hash = await hashPassword(password)
  for (const [id, name, role] of [
    ['admin', 'Admin Exemplo', 'admin'], ['office', 'Secretaria Exemplo', 'office'],
    ['director', 'Direção Exemplo', 'director'], ['teacher', 'Professor Exemplo', 'teacher'], ['other', 'Outro Professor', 'teacher'],
  ]) {
    store.run('INSERT INTO users(id,login,name,role,password,must_change) VALUES (?,?,?,?,?,0)', id, id, name, role, hash)
  }
  store.run("INSERT INTO classes(id,name,grade,shift,year) VALUES ('alpha','Turma Exemplo A','7º','Manhã',2025),('beta','Turma Exemplo B','8º','Tarde',2025)")
  store.run("INSERT INTO links VALUES ('teacher','alpha'),('other','alpha'),('other','beta')")
  store.run("INSERT INTO students(id,name,code) VALUES ('student-a','Estudante Exemplo A','FA-01'),('student-b','Estudante Exemplo B','FB-01')")
  store.run("INSERT INTO enrollments(id,student,class_id,started) VALUES ('ea','student-a','alpha','2025-01-01'),('eb','student-b','beta','2025-01-01')")
  type Method = 'POST' | 'GET' | 'PATCH' | 'DELETE'
  type Credentials = { cookie: string; csrf: string }
  const request = (method: Method, url: string, payload?: object, auth?: Credentials, from = options.origin ?? origin) => app.inject({
    method, url, headers: {
      ...(method !== 'GET' && { origin: from, 'content-type': 'application/json' }),
      ...(auth && { cookie: auth.cookie, 'x-csrf-token': auth.csrf }),
    },
    ...(method !== 'GET' && { payload: payload ?? {} }),
  })
  async function login(login: string, supplied = password): Promise<Credentials> {
    const response = await request('POST', '/api/login', { login, password: supplied })
    assert.equal(response.statusCode, 200, response.body)
    const cookie = String(response.headers['set-cookie']).split(';')[0]
    const identity = await request('GET', '/api/me', undefined, { cookie, csrf: '' })
    assert.equal(identity.statusCode, 200)
    return { cookie, csrf: identity.json().csrf }
  }
  function draft() { return { ...sample, classId: 'alpha', student: 'student-a', requestKey: randomUUID() } }
  return { ...instance, request, login, draft }
}
