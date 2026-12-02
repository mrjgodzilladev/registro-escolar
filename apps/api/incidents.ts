import type { FastifyInstance, FastifyRequest } from 'fastify'
import { randomUUID } from 'node:crypto'
import { now, type Store } from './db.ts'
import { offset, type Authenticate, type User } from './auth.ts'
import { states, transitions, type State } from '../../packages/shared/domain.ts'
import { check, csvCell, digest, fields, integer, string } from './security.ts'

type Incident = {
  id: string; author: string; student: string; class_id: string; category: string;
  happened: string; created: string; facts: string; state: State; version: number
}
const scope = `(? <> 'teacher' OR (i.author=? AND EXISTS(
  SELECT 1 FROM links l JOIN classes c ON c.id=l.class_id
  WHERE l.class_id=i.class_id AND l.teacher=i.author AND c.archived=0)))`
const joined = `FROM incidents i JOIN students s ON s.id=i.student
  JOIN classes c ON c.id=i.class_id JOIN categories g ON g.id=i.category JOIN users u ON u.id=i.author`
const summary = 'i.id,i.happened,i.created,i.state,s.name AS studentName,c.name AS className,g.name AS categoryName,u.name AS authorName'
function date(value: unknown) {
  const text = string(value, 24, 24)
  const parsed = new Date(text)
  check(Number.isFinite(parsed.getTime()) && parsed.toISOString() === text, 400, 'Confira a data e o horário.')
  return text
}
function filters(request: FastifyRequest, user: User) {
  const query = fields(request.query, 'page', 'q', 'classId', 'category', 'state', 'from', 'to', 'student')
  const params: string[] = [user.role, user.id]
  const clauses = [scope]
  const keys = { classId: 'i.class_id', category: 'i.category', state: 'i.state', student: 'i.student' } as const
  for (const key of Object.keys(keys) as (keyof typeof keys)[]) {
    if (query[key] === undefined) continue
    const value = string(query[key], 64)
    check(key !== 'state' || Object.hasOwn(states, value), 400, 'Situação inválida.')
    clauses.push(keys[key] + '=?')
    params.push(value)
  }
  for (const [key, operator] of [['from', '>='], ['to', '<=']] as const) {
    if (query[key] === undefined) continue
    clauses.push('i.happened ' + operator + ' ?')
    params.push(date(query[key]))
  }
  if (query.q !== undefined) {
    clauses.push("instr(fold_search(s.name || ' ' || c.name || ' ' || g.name),fold_search(?))>0")
    params.push(string(query.q, 100, 0))
  }
  return { where: ' WHERE ' + clauses.join(' AND '), params }
}

export function registerIncidents(app: FastifyInstance, store: Store, auth: Authenticate) {
  function read(id: string, user: User) {
    const entry = store.one<Incident & { studentName: string }>(
      `SELECT ${summary},i.facts,i.version ${joined} WHERE i.id=? AND ${scope}`, id, user.role, user.id,
    )
    check(entry, 404, 'Ocorrência não encontrada.')
    return entry
  }

  app.get('/api/incidents', request => {
    const user = auth(request, 'incidents')
    const { where, params } = filters(request, user)
    return {
      items: store.all(`SELECT ${summary} ${joined}${where} ORDER BY i.created DESC,i.id DESC LIMIT 51 OFFSET ?`, ...params, offset(request)),
      counts: store.all<{ state: State; count: number }>(`SELECT i.state,count(*) AS count ${joined}${where} GROUP BY i.state`, ...params),
    }
  })
  app.get<{ Params: { id: string } }>('/api/incidents/:id', request => {
    const user = auth(request, 'incidents')
    const id = request.params.id
    const entry = read(id, user)
    const history = store.all(`SELECT h.seq,u.name AS authorName,h.created,h.kind,h.body,h.previous,h.next
      FROM history h JOIN users u ON u.id=h.author WHERE h.incident=? ORDER BY h.seq DESC LIMIT 51 OFFSET ?`, id, offset(request))
    return { ...entry, history }
  })
  app.post('/api/incidents', (request, reply) => {
    const user = auth(request, 'incidents')
    const body = fields(request.body, 'requestKey', 'student', 'classId', 'category', 'happened', 'facts')
    const key = string(body.requestKey, 64, 16)
    const student = string(body.student, 64)
    const classId = string(body.classId, 64)
    const category = string(body.category, 64)
    const happened = date(body.happened)
    check(happened <= now(), 400, 'A data do fato ainda não chegou.')
    const facts = string(body.facts, 2000, 5)
    const fingerprint = digest(JSON.stringify([student, classId, category, happened, facts]))
    const result = store.transaction(() => {
      if (user.role === 'teacher') check(store.one(`SELECT 1 FROM links l JOIN classes c ON c.id=l.class_id
        WHERE c.archived=0 AND l.teacher=? AND l.class_id=?`, user.id, classId), 404, 'Turma não encontrada.')
      const previous = store.one<{ id: string; request_hash: string }>('SELECT id,request_hash FROM incidents WHERE author=? AND request_key=?', user.id, key)
      if (previous) {
        check(previous.request_hash === fingerprint, 409, 'Este envio já foi usado para outro registro.')
        return { id: previous.id, created: false }
      }
      const enrollment = store.one<{ id: string }>(`SELECT e.id FROM enrollments e JOIN students s ON s.id=e.student
        JOIN classes c ON c.id=e.class_id WHERE e.student=? AND e.class_id=? AND e.ended IS NULL AND s.archived=0 AND c.archived=0`, student, classId)
      check(enrollment, 409, 'Confira a matrícula atual do aluno.')
      check(store.one('SELECT id FROM categories WHERE id=? AND active=1', category), 400, 'Escolha uma categoria ativa.')
      const id = randomUUID()
      store.run(`INSERT INTO incidents(id,request_key,request_hash,student,class_id,enrollment,author,category,happened,created,facts)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`, id, key, fingerprint, student, classId, enrollment.id, user.id, category, happened, now(), facts)
      store.audit(user.id, 'incident.created', id)
      return { id, created: true }
    })
    return reply.code(result.created ? 201 : 200).send({ id: result.id })
  })

  app.post<{ Params: { id: string } }>('/api/incidents/:id/history', request => {
    const user = auth(request, 'incidents')
    const id = request.params.id
    const data = fields(request.body, 'kind', 'body', 'value', 'version')
    const kind = string(data.kind, 12)
    check(['note', 'referral', 'request', 'correction', 'state'].includes(kind), 400, 'Ação inválida.')
    if (kind === 'referral') auth(request, 'follow')
    if (kind === 'correction' || kind === 'state') auth(request, 'decide')
    const body = string(data.body, 2000, 5)
    const version = integer(data.version, 1, Number.MAX_SAFE_INTEGER)
    store.transaction(() => {
      const entry = read(id, user)
      check(entry.version === version, 409, 'O registro mudou. Atualize os detalhes e tente novamente.')
      check(entry.state !== 'closed' || ['state', 'request'].includes(kind), 409, 'Reabra o registro para complementá-lo.')
      const created = now()
      let previous: string | null = null
      let next: string | null = null
      if (kind === 'state') {
        const state = string(data.value, 16) as State
        check(transitions[entry.state].includes(state), 409, 'Essa mudança de situação não é permitida.')
        previous = entry.state
        next = state
        store.run('UPDATE incidents SET state=?,closed_at=? WHERE id=?', state, state === 'closed' ? created : null, id)
      }
      if (kind === 'correction') {
        previous = entry.facts
        next = string(data.value, 2000, 5)
        check(previous !== next, 400, 'A descrição corrigida precisa ser diferente.')
        store.run('UPDATE incidents SET facts=? WHERE id=?', next, id)
      }
      store.run('UPDATE incidents SET version=version+1 WHERE id=?', id)
      store.run('INSERT INTO history(incident,author,created,kind,body,previous,next) VALUES (?,?,?,?,?,?,?)', id, user.id, created, kind, body, previous, next)
    })
    return { ok: true }
  })

  app.delete<{ Params: { id: string } }>('/api/incidents/:id', request => {
    const user = auth(request, 'decide')
    const id = request.params.id
    const data = fields(request.body, 'confirmation', 'version')
    check(data.confirmation === 'ELIMINAR', 400, 'Confirme a eliminação.')
    const version = integer(data.version, 1, Number.MAX_SAFE_INTEGER)
    store.transaction(() => {
      check(read(id, user).version === version, 409, 'O registro mudou. Atualize os detalhes e tente novamente.')
      store.run('DELETE FROM audit WHERE target=?', id)
      store.run('DELETE FROM incidents WHERE id=?', id)
      store.audit(user.id, 'privacy.incident_deleted')
    })
    return { ok: true }
  })

  // Export intentionally excludes names, descriptions, histories and internal identifiers.
  app.post('/api/export', (request, reply) => {
    const user = auth(request, 'decide')
    const data = fields(request.body, 'from', 'to', 'purpose')
    const from = date(data.from)
    const to = date(data.to)
    const purpose = string(data.purpose, 30)
    check(['acompanhamento', 'prestacao-de-contas'].includes(purpose), 400, 'Selecione a finalidade.')
    const span = Date.parse(to) - Date.parse(from)
    check(span >= 0 && span <= 93 * 86400000, 400, 'Escolha um período de até 93 dias.')
    const records = store.transaction(() => {
      const rows = store.all<{ day: string; class: string; category: string; state: State; total: number }>(`
        SELECT substr(i.happened,1,10) AS day,c.name AS class,g.name AS category,i.state,count(*) AS total
        ${joined} WHERE i.happened BETWEEN ? AND ? GROUP BY day,c.id,g.id,i.state
        ORDER BY day,c.name,g.name,i.state LIMIT 2001`, from, to)
      check(rows.length <= 2000, 409, 'Reduza o período da exportação.')
      store.audit(user.id, 'export.' + purpose)
      return rows
    })
    const csv = ['Data UTC,Turma,Categoria,Situação,Total', ...records.map(row =>
      [row.day, row.class, row.category, states[row.state], String(row.total)].map(csvCell).join(','))].join('\r\n')
    return reply.type('text/csv; charset=utf-8').header('Content-Disposition', 'attachment; filename="ocorrencias.csv"').send(csv)
  })

  app.get('/api/retention', request => {
    auth(request, 'decide')
    const days = store.one<{ value: number }>("SELECT value FROM settings WHERE key='retention_days'")?.value ?? null
    const cutoff = days && new Date(Date.now() - days * 86400000).toISOString()
    const eligible = cutoff ? store.one<{ count: number }>('SELECT count(*) AS count FROM incidents WHERE closed_at<=?', cutoff)?.count : 0
    return { days, eligible }
  })
  app.post('/api/retention', request => {
    const user = auth(request, 'decide')
    const data = fields(request.body, 'action', 'days', 'confirmation')
    const action = string(data.action, 12)
    return store.transaction(() => {
      if (action === 'configure') {
        const days = integer(data.days, 1, 36500)
        store.run("INSERT INTO settings VALUES ('retention_days',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", days)
        store.audit(user.id, 'retention.configured')
        return { ok: true }
      }
      check(action === 'purge' && data.confirmation === 'ELIMINAR', 400, 'Confirme a eliminação.')
      const days = store.one<{ value: number }>("SELECT value FROM settings WHERE key='retention_days'")?.value
      check(days, 409, 'Configure o prazo institucional antes de executar.')
      const cutoff = new Date(Date.now() - days * 86400000).toISOString()
      store.run('DELETE FROM audit WHERE target IN (SELECT id FROM incidents WHERE closed_at<=?)', cutoff)
      const deleted = store.run('DELETE FROM incidents WHERE closed_at<=?', cutoff).changes
      store.run('DELETE FROM audit WHERE created<=?', cutoff)
      store.audit(user.id, 'retention.executed')
      return { deleted: Number(deleted) }
    })
  })
  app.delete<{ Params: { id: string } }>('/api/privacy/students/:id', request => {
    const user = auth(request, 'decide')
    const { id } = request.params
    check(fields(request.body, 'confirmation').confirmation === 'ELIMINAR', 400, 'Confirme a eliminação.')
    store.transaction(() => {
      check(store.one('SELECT id FROM students WHERE id=? AND archived=1', id), 409, 'Arquive a matrícula antes de eliminar os dados.')
      store.run('DELETE FROM audit WHERE target=? OR target IN (SELECT id FROM incidents WHERE student=?)', id, id)
      store.run('DELETE FROM students WHERE id=?', id)
      store.audit(user.id, 'privacy.student_deleted')
    })
    return { ok: true }
  })
}
