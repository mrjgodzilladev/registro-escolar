import { useEffect, useRef, useState } from 'react'
import { roles, type Role } from '../../../packages/shared/domain.ts'
import { Confirm, Form, Input, Loading, Pager, Picker, useData, valueOf, type Api, type Category, type Class, type Student } from './ui.tsx'

type Notice = (text: string) => void
function Enrollment({ api, student, saved }: { api: Api; student?: Student; saved: () => void }) {
  return <Form action={student ? 'Salvar matrícula' : 'Cadastrar aluno'} onSave={async data => {
    await api('/students' + (student ? '/' + student.id : ''), student ? 'PATCH' : 'POST', {
      name: valueOf(data, 'name'), code: valueOf(data, 'code'), classId: valueOf(data, 'classId') || null,
      ...(student ? { archived: !!student.archived } : {}),
    })
    saved()
  }}>
    <Input label="Nome do aluno" name="name" value={student?.name} />
    <Input label="Código do aluno na escola" name="code" max={50} value={student?.code ?? undefined} />
    {!student?.archived && <Picker<Class> api={api} path="/classes" label="Turma" name="classId" optional placeholder="Sem turma" initial={student?.classId ?? undefined} include={item => !item.archived} />}
  </Form>
}
export function Students({ api, notify, history }: { api: Api; notify: Notice; history: (id: string) => void }) {
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [revision, refresh] = useState(0)
  const [edit, setEdit] = useState<Student | 'new'>()
  const [confirm, setConfirm] = useState<Student>()
  const editor = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (edit) editor.current?.focus() }, [edit])
  const data = useData<Student[]>(api, '/students?page=' + page + '&q=' + encodeURIComponent(query), revision)
  function saved() { refresh(value => value + 1); setEdit(undefined); notify('Matrícula salva.') }
  return <>
    <section className="sheet form-sheet">
      <div className="detail-heading"><h2>Matrículas</h2><button type="button" className="primary" onClick={() => setEdit('new')}>Cadastrar aluno</button></div>
    {edit && <section className="form-sheet writing-page enrollment-editor" key={edit === 'new' ? edit : edit.id}>
      <div className="detail-heading"><h3 ref={editor} tabIndex={-1}>{edit === 'new' ? 'Cadastrar aluno' : 'Editar matrícula'}</h3><button type="button" onClick={() => setEdit(undefined)}>Cancelar</button></div>
      <Enrollment api={api} student={edit === 'new' ? undefined : edit} saved={saved} />
    </section>}
      <label>Buscar aluno<input type="search" maxLength={100} value={query} onChange={event => { setPage(1); setQuery(event.target.value) }} /></label>
      {!data.value ? <Loading error={data.error} retry={data.retry} /> : <ul className="directory">
        {data.value.slice(0, 50).map(item => <li key={item.id}><span><strong>{item.name}</strong><small>{item.code} · {item.archived ? 'Arquivada' : 'Ativa'}</small></span>
          <div className="actions"><button onClick={() => history(item.id)}>Histórico</button><button onClick={() => setEdit(item)}>Editar</button>
            <button onClick={() => setConfirm(item)}>{item.archived ? 'Reativar' : 'Arquivar'}</button></div></li>)}
        {!data.value.length && <li>Nenhum aluno encontrado.</li>}
      </ul>}
      {data.value && <Pager page={page} more={data.value.length > 50} change={setPage} />}
    </section>
    {confirm && <Confirm question={confirm.archived ? 'Reativar esta matrícula?' : 'Arquivar esta matrícula?'} action={confirm.archived ? 'Reativar matrícula' : 'Arquivar matrícula'} onClose={() => setConfirm(undefined)} onConfirm={async () => {
      await api('/students/' + confirm.id, 'PATCH', { name: confirm.name, code: confirm.code, classId: null, archived: !confirm.archived })
      saved()
    }}><p>{confirm.archived ? 'Escolha uma turma depois de reativar a matrícula.' : 'O aluno sai da lista da turma. O histórico continua disponível à equipe autorizada.'}</p></Confirm>}
  </>
}
export function Classes({ api, notify, manage }: { api: Api; notify: Notice; manage: boolean }) {
  const [page, setPage] = useState(1)
  const [revision, refresh] = useState(0)
  const [selected, select] = useState<Class>()
  const [confirm, setConfirm] = useState<Class>()
  const [newClass, setNew] = useState(false)
  const [rosterPage, setRosterPage] = useState(1)
  const [linkPage, setLinkPage] = useState(1)
  const rosterTitle = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (selected) rosterTitle.current?.focus() }, [selected])
  const data = useData<Class[]>(api, '/classes?page=' + page, revision)
  const roster = useData<Student[]>(api, selected ? '/students?classId=' + selected.id + '&page=' + rosterPage : null, revision)
  const links = useData<{ id: string; name: string }[]>(api, manage && selected ? '/classes/' + selected.id + '/links?page=' + linkPage : null, revision)
  function saved(text: string) { refresh(value => value + 1); notify(text) }
  return <>
    <section className="sheet form-sheet">
      <div className="detail-heading"><h2>{manage ? 'Cadastro de turmas' : 'Lista de turmas'}</h2>{manage && <button className="primary" onClick={() => setNew(!newClass)}>{newClass ? 'Cancelar' : 'Criar turma'}</button>}</div>
      {newClass && <Form action="Salvar turma" onSave={async form => {
        await api('/classes', 'POST', { name: valueOf(form, 'name'), grade: valueOf(form, 'grade'), shift: valueOf(form, 'shift'), year: Number(valueOf(form, 'year')) })
        setNew(false); saved('Turma salva.')
      }}><div className="form-grid"><Input label="Nome da turma" name="name" max={80} /><Input label="Série" name="grade" max={60} />
        <label>Turno<select name="shift"><option>Manhã</option><option>Tarde</option><option>Noite</option><option>Integral</option></select></label>
        <Input label="Ano letivo" name="year" type="number" value={new Date().getFullYear()} /></div></Form>}
      {!data.value ? <Loading error={data.error} retry={data.retry} /> : <ul className="directory">
        {data.value.slice(0, 50).map(item => <li key={item.id}><span><strong>{item.name}</strong><small>{item.grade} · {item.shift} · {item.year}{item.archived ? ' · Arquivada' : ''}</small></span>
          <div className="actions"><button onClick={() => { select(item); setRosterPage(1); setLinkPage(1) }}>Ver turma</button>{manage && !item.archived && <button onClick={() => setConfirm(item)}>Arquivar</button>}</div></li>)}
        {!data.value.length && <li>Nenhuma turma disponível.</li>}
      </ul>}
      {data.value && <Pager page={page} more={data.value.length > 50} change={setPage} />}
    </section>
    {selected && <section className="sheet form-sheet" key={selected.id}><div className="detail-heading"><h2 ref={rosterTitle} tabIndex={-1}>{selected.name}</h2><button onClick={() => select(undefined)}>Fechar turma</button></div>
      <h3>Alunos da turma</h3>
      {!roster.value ? <Loading error={roster.error} retry={roster.retry} /> : <>
        {roster.value.length ? <ul>{roster.value.slice(0, 50).map(item => <li key={item.id}>{item.name}</li>)}</ul> : <p className="hint">Nenhum aluno vinculado.</p>}
        <Pager page={rosterPage} more={roster.value.length > 50} change={setRosterPage} />
      </>}
      {manage && !selected.archived && <>
        <h3>Professores vinculados</h3>
        {!links.value ? <Loading error={links.error} retry={links.retry} /> : <>
          <ul className="directory">{links.value.slice(0, 50).map(item => <li key={item.id}>{item.name}</li>)}</ul>
          {!links.value.length && <p className="hint">Nenhum professor vinculado.</p>}
          <Pager page={linkPage} more={links.value.length > 50} change={setLinkPage} />
        </>}
        <Form action="Salvar vínculo" onSave={async form => {
          await api('/classes/' + selected.id + '/links', 'POST', { teacher: valueOf(form, 'teacher'), linked: valueOf(form, 'linked') === 'yes' })
          saved('Vínculo atualizado.')
        }}><Picker api={api} path="/teachers" name="teacher" label="Professor" />
          <label>Ação<select name="linked"><option value="yes">Vincular</option><option value="no">Desvincular</option></select></label></Form>
      </>}
    </section>}
    {confirm && <Confirm question="Arquivar esta turma?" action="Arquivar turma" onClose={() => setConfirm(undefined)} onConfirm={async () => {
      await api('/classes/' + confirm.id, 'PATCH', { archived: true }); select(undefined); saved('Turma arquivada.')
    }}><p>Os vínculos serão encerrados e os registros continuarão disponíveis à equipe autorizada.</p></Confirm>}
  </>
}

type Account = { id: string; name: string; login: string; role: Role; active: number }
export function Accounts({ api, notify, self }: { api: Api; notify: Notice; self: string }) {
  const [page, setPage] = useState(1)
  const [revision, refresh] = useState(0)
  const [password, showPassword] = useState('')
  const [edit, setEdit] = useState<Account>()
  const [creating, setCreating] = useState(false)
  const data = useData<Account[]>(api, '/accounts?page=' + page, revision)
  function saved(password?: string) { showPassword(password ?? ''); refresh(value => value + 1); notify('Conta atualizada.') }
  return <>
    {password && <section className="sheet form-sheet" aria-live="polite"><h2>Senha provisória</h2><p>Entregue por um canal seguro. A senha vence em 24 horas e será trocada no primeiro acesso.</p><code className="written">{password}</code>
      <button onClick={() => showPassword('')}>Ocultar senha</button></section>}
    <section className="sheet form-sheet">
      <div className="detail-heading"><h2>Contas individuais</h2><button className="primary" onClick={() => setCreating(!creating)}>{creating ? 'Cancelar' : 'Criar conta'}</button></div>
      {creating && <Form action="Criar conta" onSave={async form => {
        const result = await api<{ password: string }>('/accounts', 'POST', { name: valueOf(form, 'name'), login: valueOf(form, 'login'), role: valueOf(form, 'role') })
        setCreating(false); saved(result.password)
      }}><Input label="Nome" name="name" /><Input label="Usuário" name="login" max={64} /><RolePicker role="teacher" /></Form>}
      {!data.value ? <Loading error={data.error} retry={data.retry} /> : <ul className="directory">
        {data.value.slice(0, 50).map(item => <li key={item.id}><span><strong>{item.name}</strong><small>{item.login} · {roles[item.role]} · {item.active ? 'Ativa' : 'Desativada'}</small></span>
          {item.id !== self && <button onClick={() => setEdit(item)}>Gerenciar</button>}</li>)}
      </ul>}
      {data.value && <Pager page={page} more={data.value.length > 50} change={setPage} />}
    </section>
    {edit && <Confirm question={'Acesso de ' + edit.name} action="Salvar alteração" onClose={() => setEdit(undefined)} onConfirm={async form => {
      const action = valueOf(form, 'action')
      const result = await api<{ password?: string }>('/accounts/' + edit.id, 'PATCH', action === 'update'
        ? { action, role: valueOf(form, 'role'), active: valueOf(form, 'active') === 'yes' } : { action })
      saved(result.password)
    }}><label>Ação<select name="action"><option value="update">Alterar cargo ou ativação</option><option value="revoke">Encerrar sessões</option><option value="reset">Gerar senha provisória</option></select></label>
      <RolePicker role={edit.role} /><label>Conta<select name="active" defaultValue={edit.active ? 'yes' : 'no'}><option value="yes">Ativa</option><option value="no">Desativada</option></select></label>
    </Confirm>}
  </>
}
function RolePicker({ role }: { role: Role }) {
  return <label>Cargo<select name="role" defaultValue={role}>{Object.entries(roles).map(([key, title]) => <option value={key} key={key}>{title}</option>)}</select></label>
}

export function Settings({ api, notify }: { api: Api; notify: Notice }) {
  const [revision, refresh] = useState(0)
  const [page, setPage] = useState(1)
  const [student, setStudent] = useState('')
  const [confirm, setConfirm] = useState<'student' | 'retention'>()
  const retention = useData<{ days: number | null; eligible: number }>(api, '/retention', revision)
  const categories = useData<Category[]>(api, '/categories?page=' + page, revision)
  const [category, setCategory] = useState<Category>()
  function saved(text: string) { notify(text); refresh(value => value + 1) }
  return <>
    <section className="sheet form-sheet"><h2>Exportar resumo CSV</h2><p className="hint">O arquivo traz totais por turma, categoria, situação e dia no horário UTC.</p>
      <Form action="Baixar CSV" onSave={async form => {
        const csv = await api<string>('/export', 'POST', {
          from: new Date(valueOf(form, 'from') + 'T00:00:00').toISOString(),
          to: new Date(valueOf(form, 'to') + 'T23:59:59.999').toISOString(), purpose: valueOf(form, 'purpose'),
        })
        const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
        const link = Object.assign(document.createElement('a'), { href: url, download: 'ocorrencias.csv' })
        link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); notify('Exportação registrada.')
      }}><div className="form-grid"><Input label="De" name="from" type="date" /><Input label="Até" name="to" type="date" /></div>
        <label>Finalidade<select name="purpose"><option value="acompanhamento">Acompanhamento escolar</option><option value="prestacao-de-contas">Prestação de contas</option></select></label>
      </Form></section>
    <section className="sheet form-sheet"><h2>Categorias</h2>
      {!categories.value ? <Loading error={categories.error} retry={categories.retry} /> : <><ul className="directory">{categories.value.slice(0, 50).map(item => <li key={item.id}>{item.name}{!item.active && ' (inativa)'} <button onClick={() => setCategory(item)}>Editar</button></li>)}</ul>
        <Pager page={page} more={categories.value.length > 50} change={setPage} /></>}
      <Form key={category?.id ?? revision} action={category ? 'Salvar categoria' : 'Criar categoria'} onSave={async form => {
        await api('/categories', 'POST', { name: valueOf(form, 'name'), active: valueOf(form, 'active') === 'yes', ...(category && { id: category.id }) })
        setCategory(undefined); saved('Categoria salva.')
      }}><Input label="Nome da categoria" name="name" value={category?.name} max={60} />
        <label>Disponibilidade<select name="active" defaultValue={category && !category.active ? 'no' : 'yes'}><option value="yes">Ativa</option><option value="no">Inativa</option></select></label>
        {category && <button type="button" onClick={() => setCategory(undefined)}>Cancelar edição</button>}
      </Form></section>
    <section className="sheet form-sheet"><h2>Retenção e eliminação</h2>
      <p className="hint">Antes de eliminar registros, confira o prazo de guarda da escola e o que precisa ser feito com as cópias de segurança.</p>
      {!retention.value ? <Loading error={retention.error} retry={retention.retry} /> : <>
        <Form key={revision} action="Salvar prazo" onSave={async form => {
          await api('/retention', 'POST', { action: 'configure', days: Number(valueOf(form, 'days')) }); saved('Prazo salvo.')
        }}><Input label="Prazo após a conclusão, em dias" name="days" type="number" value={retention.value.days ?? undefined} /></Form>
        <p>{retention.value.eligible === 0 ? 'Nenhum registro atingiu o prazo de guarda.' : retention.value.eligible === 1 ? '1 registro concluído atingiu o prazo de guarda.' : `${retention.value.eligible} registros concluídos atingiram o prazo de guarda.`}</p>
        <button className="danger" disabled={!retention.value.days} onClick={() => setConfirm('retention')}>Eliminar registros pelo prazo</button>
      </>}
      <h3>Eliminar dados de aluno arquivado</h3>
      <Picker<Student> key={revision} api={api} path="/students" name="privacy" label="Aluno arquivado" include={item => !!item.archived} onPick={setStudent} search="Buscar aluno" />
      <button className="danger" disabled={!student} onClick={() => setConfirm('student')}>Eliminar dados do aluno</button>
    </section>
    {confirm && <Confirm question="Confirmar eliminação permanente?" action="Eliminar dados" onClose={() => setConfirm(undefined)} onConfirm={async form => {
      const confirmation = valueOf(form, 'confirmation')
      if (confirm === 'student') await api('/privacy/students/' + student, 'DELETE', { confirmation })
      else await api('/retention', 'POST', { action: 'purge', confirmation })
      setStudent(''); saved('Eliminação executada.')
    }}><p>Digite ELIMINAR para confirmar a operação. A instituição deve aplicar a política aos backups.</p><Input name="confirmation" label="Confirmação" /></Confirm>}
  </>
}
