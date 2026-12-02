import type { FastifyInstance } from 'fastify'
import { randomUUID } from 'node:crypto'
import { now, type Store } from './db.ts'
import { offset, type Authenticate } from './auth.ts'
import { check, fields, flag, integer, string } from './security.ts'

export function registerSchool(app: FastifyInstance, store: Store, auth: Authenticate) {
  app.get('/api/classes', request => {
    const user = auth(request, 'incidents')
    const q = (request.query as Record<string, unknown>).q
    const search = q === undefined ? '' : string(q, 100, 0)
    return store.all(`SELECT c.* FROM classes c
      WHERE (? <> 'teacher' OR (c.archived=0 AND EXISTS (SELECT 1 FROM links l WHERE l.class_id=c.id AND l.teacher=?)))
        AND instr(fold_search(c.name),fold_search(?))>0
      ORDER BY c.archived,c.year DESC,c.name,c.id LIMIT 51 OFFSET ?`, user.role, user.id, search, offset(request))
  })
  app.post('/api/classes', (request, reply) => {
    const user = auth(request, 'school')
    const data = fields(request.body, 'name', 'grade', 'shift', 'year')
    const id = randomUUID()
    store.transaction(() => {
      store.run('INSERT INTO classes(id,name,grade,shift,year) VALUES (?,?,?,?,?)', id,
        string(data.name, 80), string(data.grade, 60), string(data.shift, 40), integer(data.year, 2000, 2100))
      store.audit(user.id, 'class.created', id)
    })
    return reply.code(201).send({ id })
  })
  app.patch<{ Params: { id: string } }>('/api/classes/:id', request => {
    const user = auth(request, 'school')
    const id = request.params.id
    const archived = flag(fields(request.body, 'archived').archived)
    check(archived === 1, 400, 'O arquivamento encerra a turma.')
    store.transaction(() => {
      check(store.run('UPDATE classes SET archived=1 WHERE id=? AND archived=0', id).changes, 404, 'Turma ativa não encontrada.')
      store.run('UPDATE enrollments SET ended=? WHERE class_id=? AND ended IS NULL', now(), id)
      store.run('DELETE FROM links WHERE class_id=?', id)
      store.audit(user.id, 'class.archived', id)
    })
    return { ok: true }
  })
  app.get('/api/teachers', request => {
    auth(request, 'school')
    return store.all("SELECT id,name FROM users WHERE role='teacher' AND active=1 ORDER BY name,id LIMIT 51 OFFSET ?", offset(request))
  })
  app.get<{ Params: { id: string } }>('/api/classes/:id/links', request => {
    auth(request, 'school')
    return store.all(`SELECT u.id,u.name FROM links l JOIN users u ON u.id=l.teacher
      WHERE l.class_id=? ORDER BY u.name,u.id LIMIT 51 OFFSET ?`, request.params.id, offset(request))
  })
  app.post<{ Params: { id: string } }>('/api/classes/:id/links', request => {
    const user = auth(request, 'school')
    const data = fields(request.body, 'teacher', 'linked')
    const teacher = string(data.teacher, 64)
    const classId = request.params.id
    const linked = flag(data.linked)
    store.transaction(() => {
      check(store.one('SELECT id FROM classes WHERE id=? AND archived=0', classId), 404, 'Turma ativa não encontrada.')
      if (linked) {
        check(store.one("SELECT id FROM users WHERE id=? AND role='teacher' AND active=1", teacher), 400, 'Selecione um professor ativo.')
        store.run('INSERT OR IGNORE INTO links VALUES (?,?)', teacher, classId)
      } else store.run('DELETE FROM links WHERE teacher=? AND class_id=?', teacher, classId)
      store.audit(user.id, linked ? 'teacher.linked' : 'teacher.unlinked', classId)
    })
    return { ok: true }
  })
  app.get('/api/students', request => {
    const user = auth(request, 'incidents')
    const query = request.query as Record<string, unknown>
    const classId = query.classId === undefined ? null : string(query.classId, 64)
    const q = query.q === undefined ? '' : string(query.q, 100, 0)
    if (user.role === 'teacher') {
      check(classId && store.one(`SELECT 1 FROM links l JOIN classes c ON c.id=l.class_id
        WHERE c.archived=0 AND l.class_id=? AND l.teacher=?`, classId, user.id), 404, 'Turma não encontrada.')
    }
    return store.all(`SELECT s.id,s.name,${user.role === 'teacher' ? 'NULL' : 's.code'} AS code,s.archived,e.class_id AS classId
      FROM students s LEFT JOIN enrollments e ON e.student=s.id AND e.ended IS NULL
      WHERE (? IS NULL OR e.class_id=?) AND (? <> 'teacher' OR s.archived=0)
        AND instr(fold_search(s.name || ' ' || CASE WHEN ?='teacher' THEN '' ELSE s.code END),fold_search(?))>0
      ORDER BY s.archived,s.name,s.id LIMIT 51 OFFSET ?`, classId, classId, user.role, user.role, q, offset(request))
  })
  function place(id: string, value: unknown) {
    const classId = value === null ? null : string(value, 64)
    if (classId) check(store.one('SELECT id FROM classes WHERE id=? AND archived=0', classId), 400, 'Selecione uma turma ativa.')
    const existing = store.one<{ class_id: string }>('SELECT class_id FROM enrollments WHERE student=? AND ended IS NULL', id)
    if ((existing?.class_id ?? null) === classId) return
    const date = now()
    store.run('UPDATE enrollments SET ended=? WHERE student=? AND ended IS NULL', date, id)
    if (classId) store.run('INSERT INTO enrollments(id,student,class_id,started) VALUES (?,?,?,?)', randomUUID(), id, classId, date)
  }
  app.post('/api/students', (request, reply) => {
    const user = auth(request, 'school')
    const data = fields(request.body, 'name', 'code', 'classId')
    const id = randomUUID()
    store.transaction(() => {
      const code = string(data.code, 50)
      check(!store.one('SELECT id FROM students WHERE code=?', code), 409, 'Esse identificador já está em uso.')
      store.run('INSERT INTO students(id,name,code) VALUES (?,?,?)', id, string(data.name, 100), code)
      place(id, data.classId)
      store.audit(user.id, 'student.created', id)
    })
    return reply.code(201).send({ id })
  })
  app.patch<{ Params: { id: string } }>('/api/students/:id', request => {
    const user = auth(request, 'school')
    const id = request.params.id
    const data = fields(request.body, 'name', 'code', 'classId', 'archived')
    store.transaction(() => {
      const archived = flag(data.archived)
      const code = string(data.code, 50)
      check(!store.one('SELECT id FROM students WHERE code=? AND id<>?', code, id), 409, 'Esse identificador já está em uso.')
      check(store.run('UPDATE students SET name=?,code=?,archived=? WHERE id=?', string(data.name, 100), code, archived, id).changes, 404, 'Aluno não encontrado.')
      place(id, archived ? null : data.classId)
      store.audit(user.id, 'student.updated', id)
    })
    return { ok: true }
  })
  app.get('/api/categories', request => {
    auth(request, 'incidents')
    return store.all('SELECT * FROM categories ORDER BY active DESC,name,id LIMIT 51 OFFSET ?', offset(request))
  })
  app.post('/api/categories', request => {
    const user = auth(request, 'decide')
    const data = fields(request.body, 'name', 'id', 'active')
    const name = string(data.name, 60)
    const active = flag(data.active)
    const id = data.id === undefined ? randomUUID() : string(data.id, 64)
    store.transaction(() => {
      check(!store.one('SELECT id FROM categories WHERE name=? AND id<>?', name, id), 409, 'Essa categoria já existe.')
      if (data.id === undefined) store.run('INSERT INTO categories VALUES (?,?,?)', id, name, active)
      else check(store.run('UPDATE categories SET name=?,active=? WHERE id=?', name, active, id).changes, 404, 'Categoria não encontrada.')
      store.audit(user.id, 'category.updated', id)
    })
    return { id }
  })
}
