import { useRef, useState } from 'react'
import { states, transitions, type Role, type State } from '../../../packages/shared/domain.ts'
import { Confirm, dateTime, Form, Input, Loading, localTime, Pager, Picker, useData, valueOf, type Api, type Category, type Class, type Item, type Student, type Viewer } from './ui.tsx'

const queues = {
  office: [['registered', 'Recebidas'], ['review', 'Em análise'], ['following', 'Em acompanhamento'], ['', 'Todas']],
  director: [['following', 'Em acompanhamento'], ['review', 'Em análise'], ['closed', 'Concluídas'], ['', 'Todas']],
} as const

export function Ledger({ api, revision, open, role, initialStudent = '' }: {
  api: Api; revision: number; open: (id: string) => void; role: Role; initialStudent?: string
}) {
  const tabs = !initialStudent && (role === 'office' || role === 'director') ? queues[role] : null
  const [queue, setQueue] = useState<string>(tabs?.[0][0] ?? '')
  const [filters, setFilters] = useState(new URLSearchParams())
  const [reset, setReset] = useState(0)
  const [page, setPage] = useState(1)
  const query = new URLSearchParams(filters)
  if (initialStudent) query.set('student', initialStudent)
  if (queue) query.set('state', queue)
  query.set('page', String(page))
  const data = useData<{ items: Item[] }>(api, '/incidents?' + query, revision)
  return <section className="register" aria-label="Ocorrências">
    {tabs && <nav className="queue" aria-label="Filas de ocorrências">
      {tabs.map(([state, label]) => <button type="button" key={state} aria-pressed={queue === state} onClick={() => {
        setQueue(state)
        setPage(1)
        if (filters.has('state')) {
          const remaining = new URLSearchParams(filters)
          remaining.delete('state')
          setFilters(remaining)
        }
      }}>{label}</button>)}
    </nav>}
    <Form key={reset} action="Buscar" className="register-search" afterSubmit={
      <details className="advanced-filters">
        <summary>Mais filtros</summary>
        <div className="form-grid">
          <Picker<Class> api={api} path="/classes" name="classId" label="Turma" placeholder="Todas as turmas" optional />
          <Picker<Category> api={api} path="/categories" name="category" label="Categoria" placeholder="Todas as categorias" optional />
          {!queue && <label>Situação<select name="state"><option value="">Todas</option>{Object.entries(states).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>}
          <Input name="from" label="Do dia" type="date" optional /><Input name="to" label="Até o dia" type="date" optional />
        </div>
      </details>
    } onSave={async form => {
      const applied = new URLSearchParams()
      for (const key of ['q', 'classId', 'category', 'state']) {
        const value = valueOf(form, key).trim()
        if (value) applied.set(key, value)
      }
      const from = valueOf(form, 'from')
      const to = valueOf(form, 'to')
      if (from && to && from > to) throw new Error('A data inicial deve vir antes da final.')
      if (from) applied.set('from', new Date(from + 'T00:00:00').toISOString())
      if (to) applied.set('to', new Date(to + 'T23:59:59.999').toISOString())
      setPage(1); setFilters(applied)
    }}>
      <Input label="Buscar ocorrências" name="q" type="search" placeholder="Aluno, turma ou categoria" optional />
    </Form>
    {filters.size > 0 && <div className="filter-note">
      <span>Busca filtrada</span><button type="button" className="quiet" onClick={() => { setReset(reset + 1); setPage(1); setFilters(new URLSearchParams()) }}>Limpar filtros</button>
    </div>}
    {!data.value ? <Loading error={data.error} retry={data.retry} /> : data.value.items.length === 0
      ? <div className="empty register-empty" role="status">
        <strong>{queue && !filters.size ? 'Nenhuma ocorrência nesta fila.' : 'Nenhuma ocorrência encontrada.'}</strong>
        <p>{filters.size ? 'Experimente limpar os filtros.' : initialStudent ? 'O histórico aparece aqui quando houver registros.' : queue ? 'Abra Todas para consultar os outros registros.' : 'Os registros aparecem aqui assim que forem salvos.'}</p>
      </div>
      : <><div className="ledger-head" aria-hidden="true"><span>Aluno e turma</span><span>Categoria</span><span>Data do fato</span><span>Situação</span><span /></div>
        <ul className="ledger">{data.value.items.slice(0, 50).map(item => <li key={item.id}><button type="button" onClick={() => open(item.id)}>
          <span className="entry-student"><strong>{item.studentName}</strong><small>{item.className}</small></span>
          <span className="entry-category">{item.categoryName}</span><time dateTime={item.happened}>{dateTime(item.happened)}</time>
          <span className="entry-state"><Badge state={item.state} /></span><span className="entry-arrow" aria-hidden="true">›</span>
        </button></li>)}</ul></>}
    {data.value && <Pager page={page} more={data.value.items.length > 50} change={setPage} />}
  </section>
}
export function Badge({ state }: { state: State }) { return <span className={'badge ' + state}>{states[state]}</span> }

export function NewIncident({ api, saved }: { api: Api; saved: (id: string) => void }) {
  const [classId, setClass] = useState('')
  const key = useRef<{ id: string; body: string } | null>(null)
  return <section className="sheet form-sheet writing-page">
    <Form action="Salvar ocorrência" busyLabel="Salvando ocorrência…" onSave={async form => {
      const body = {
        classId: valueOf(form, 'classId'), student: valueOf(form, 'student'), category: valueOf(form, 'category'),
        happened: new Date(valueOf(form, 'happened')).toISOString(), facts: valueOf(form, 'facts'),
      }
      const serialized = JSON.stringify(body)
      if (key.current?.body !== serialized) key.current = { id: crypto.randomUUID(), body: serialized }
      saved((await api<{ id: string }>('/incidents', 'POST', { ...body, requestKey: key.current.id })).id)
    }}>
      <div className="form-grid">
        <Picker<Class> label="Turma" name="classId" placeholder="Selecione a turma" path="/classes" api={api} include={item => !item.archived} onPick={setClass} search="Buscar turma" />
        {classId ? <Picker<Student> key={classId} label="Aluno" name="student" placeholder="Escolha o aluno" path={'/students?classId=' + encodeURIComponent(classId)} api={api} include={item => !item.archived} search="Buscar aluno" />
          : <label>Aluno<select disabled><option>Selecione a turma primeiro</option></select></label>}
        <Picker<Category> label="Categoria" name="category" path="/categories" api={api} include={item => !!item.active} />
        <Input name="happened" label="Data e horário do fato" type="datetime-local" value={localTime()} />
      </div>
      <label>O que aconteceu?<span className="hint" id="facts-hint">Conte o que você viu ou ouviu. Inclua apenas o que a equipe precisa saber para acompanhar o caso.</span>
        <textarea name="facts" required minLength={5} maxLength={2000} aria-describedby="facts-hint" rows={6} />
      </label>
    </Form>
  </section>
}
const kinds = { note: 'Complementação', referral: 'Encaminhamento', request: 'Pedido de correção', correction: 'Correção', state: 'Mudança de situação' } as const
type History = { seq: number; authorName: string; created: string; kind: keyof typeof kinds; body: string; previous: string | null; next: string | null }
type Detail = Item & { facts: string; version: number; history: History[] }
export function Incident({ api, id, viewer, onSave, onDelete }: { api: Api; id: string; viewer: Viewer; onSave: (text: string) => void; onDelete: () => void }) {
  const [page, setPage] = useState(1)
  const [revision, refresh] = useState(0)
  const [purge, setPurge] = useState(false)
  const [kind, setKind] = useState<keyof typeof kinds>('note')
  const data = useData<Detail>(api, '/incidents/' + id + '?page=' + page, revision)
  const item = data.value
  if (!item) return <Loading error={data.error} retry={data.retry} />
  const closed = item.state === 'closed'
  const options: (keyof typeof kinds)[] = closed ? ['request'] : ['note', 'request']
  if (!closed && viewer.role !== 'teacher') options.push('referral')
  if (viewer.role === 'director') {
    if (!closed) options.push('correction')
    options.push('state')
  }
  const selected = options.includes(kind) ? kind : options[0]
  return <>
    <article className="sheet form-sheet writing-page">
      <div className="detail-heading"><h2>{item.studentName}</h2><Badge state={item.state} /></div>
      <dl className="metadata"><div><dt>Turma do registro</dt><dd>{item.className}</dd></div><div><dt>Categoria</dt><dd>{item.categoryName}</dd></div>
        <div><dt>Data do fato</dt><dd>{dateTime(item.happened)}</dd></div><div><dt>Registrada por</dt><dd>{item.authorName} · {dateTime(item.created)}</dd></div></dl>
      <h3>Descrição dos fatos</h3><p className="written">{item.facts}</p>
    </article>
    <section className="sheet form-sheet"><h2>{viewer.role === 'teacher' ? 'Complementações e correções' : viewer.role === 'office' ? 'Encaminhamentos' : 'Providências'}</h2>
      <Form key={item.version} action="Salvar atualização" onSave={async form => {
        await api('/incidents/' + id + '/history', 'POST', {
          kind: selected, body: valueOf(form, 'body'), value: valueOf(form, 'value'), version: item.version,
        })
        setPage(1); refresh(current => current + 1); onSave('Atualização registrada.')
      }}>
        <label>O que você quer registrar?<select value={selected} onChange={event => setKind(event.target.value as keyof typeof kinds)}>{options.map(option => <option key={option} value={option}>{kinds[option]}</option>)}</select></label>
        {selected === 'state' && <label>Próxima situação<select name="value" required>{transitions[item.state].map(state => <option key={state} value={state}>{states[state]}</option>)}</select></label>}
        {selected === 'correction' && <label>Descrição corrigida<textarea name="value" required maxLength={2000} defaultValue={item.facts} rows={4} /></label>}
        <label>{selected === 'state' || selected === 'correction' ? 'Justificativa' : 'O que precisa ficar registrado?'}<textarea key={selected} name="body" required minLength={5} maxLength={2000} rows={3} /></label>
      </Form>
      <button type="button" onClick={data.retry}>Recarregar registro</button>
    </section>
    <section className="sheet form-sheet"><h2>Histórico de alterações</h2>
      {item.history.length === 0 ? <p className="hint">O registro ainda não recebeu complementações ou mudanças de situação.</p> : <ol className="timeline">{item.history.slice(0, 50).map(row => <li key={row.seq}>
        <strong>{kinds[row.kind]}</strong><small>{row.authorName} · {dateTime(row.created)}</small><p className="written">{row.body}</p>
        {row.kind === 'state' && <p>{states[row.previous as State]} → {states[row.next as State]}</p>}
        {row.kind === 'correction' && <details><summary>Ver textos da correção</summary><p className="written"><strong>Anterior</strong><br />{row.previous}</p><p className="written"><strong>Corrigido</strong><br />{row.next}</p></details>}
      </li>)}</ol>}
      <Pager page={page} more={item.history.length > 50} change={setPage} />
    </section>
    {viewer.role === 'director' && <button className="quiet danger" onClick={() => setPurge(true)}>Eliminar ocorrência</button>}
    {purge && <Confirm question="Eliminar esta ocorrência?" action="Eliminar ocorrência" onClose={() => setPurge(false)} onConfirm={async data => {
      await api('/incidents/' + id, 'DELETE', { confirmation: valueOf(data, 'confirmation'), version: item.version })
      onDelete()
    }}><p>A eliminação inclui o histórico. Confira as obrigações de guarda e aplique a política aos backups.</p>
      <Input label="Digite ELIMINAR para confirmar" name="confirmation" />
    </Confirm>}
  </>
}
