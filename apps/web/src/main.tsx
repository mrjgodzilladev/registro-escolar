import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { roles } from '../../../packages/shared/domain.ts'
import { Accounts, Classes, Settings, Students } from './management.tsx'
import { Incident, Ledger, NewIncident } from './ledger.tsx'
import { Form, Input, Loading, makeApi, message, valueOf, type Viewer } from './ui.tsx'
import './style.css'

type Page = 'ledger' | 'new' | 'detail' | 'classes' | 'students' | 'accounts' | 'settings' | 'password'
const headings: Record<Page, string> = {
  ledger: 'Livro de ocorrências', new: 'Nova ocorrência', detail: 'Detalhes da ocorrência',
  classes: 'Turmas', students: 'Alunos', accounts: 'Contas', settings: 'Relatórios e guarda', password: 'Alterar senha',
}
const ledgerHeadings = { teacher: 'Meus registros', office: 'Registros recebidos', director: 'Acompanhamento', admin: 'Contas' }
function Brand() {
  return <div className="brand"><img src="/marca.svg" alt="" width="34" height="34" /><span>Registro Escolar</span></div>
}
function App() {
  const csrf = useRef('')
  const [viewer, setViewer] = useState<Viewer | null>()
  const [bootError, setBootError] = useState('')
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState<Page>('ledger')
  const [id, setId] = useState('')
  const [student, setStudent] = useState('')
  const [revision, setRevision] = useState(0)
  const [menu, setMenu] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('registro-theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  const title = useRef<HTMLHeadingElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const changed = useRef(false)
  const api = useMemo(() => makeApi(() => csrf.current, () => {
    csrf.current = ''; setViewer(null); setId(''); setStudent(''); setNotice('Sua sessão expirou. Entre novamente.')
  }), [])
  async function identify(initial = false) {
    try {
      const result = await api<{ user: Viewer; csrf: string }>('/me')
      csrf.current = result.csrf
      setMenu(false)
      setPage(result.user.must_change ? 'password' : result.user.role === 'admin' ? 'accounts' : 'ledger')
      setViewer(result.user)
      setBootError('')
    } catch (error) {
      if (!initial) throw error
      if (message(error).startsWith('Sua sessão expirou')) setViewer(null)
      else setBootError(message(error))
    }
  }
  useEffect(() => { void identify(true) }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('registro-theme', theme)
  }, [theme])
  useEffect(() => { if (changed.current) title.current?.focus() }, [page, viewer])
  const toggle = <button type="button" className="quiet theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Tema claro' : 'Tema escuro'}</button>
  function go(next: Page, target = '') {
    changed.current = true
    setNotice(''); setMenu(false); setPage(next); setId(target)
    if (next === page) title.current?.focus()
  }
  function end(text = '') {
    csrf.current = ''; setViewer(null); setId(''); setStudent(''); setNotice(text)
  }
  if (viewer === undefined) return <main className="login"><Brand /><Loading error={bootError} retry={() => { setBootError(''); void identify(true) }} /></main>
  if (!viewer) return <main className="login">
    <section className="login-sheet">
      <Brand /><div className="login-heading"><h1 ref={title} tabIndex={-1}>Entre na sua conta</h1><p>Use o acesso que a escola entregou a você.</p></div>
      {notice && <p role="status" className="notice">{notice}</p>}
      <Form action="Entrar" onSave={async form => {
        await api('/login', 'POST', { login: valueOf(form, 'login'), password: valueOf(form, 'current') })
        setNotice(''); changed.current = true; await identify()
      }}><Input label="Usuário" name="login" max={64} /><Input label="Senha" name="current" type="password" max={128} /></Form>
    </section>
    <footer>{toggle}</footer>
  </main>
  const nav: Page[] = viewer.must_change ? ['password'] : viewer.role === 'admin' ? ['accounts', 'password']
    : ['ledger', 'classes', ...(viewer.role === 'office' ? ['students' as const] : []), ...(viewer.role === 'director' ? ['settings' as const] : []), 'password']
  const ledgerTitle = ledgerHeadings[viewer.role]
  function item(target: Page) {
    const label = target === 'ledger' ? ledgerTitle : target === 'classes' && viewer?.role === 'teacher' ? 'Minhas turmas' : headings[target]
    return <button key={target} type="button" aria-current={page === target || target === 'ledger' && ['new', 'detail'].includes(page) ? 'page' : undefined}
      onClick={() => { setStudent(''); go(target) }}>{label}</button>
  }
  return <div className="shell">
    <a className="skip" href="#content">Pular para o conteúdo</a>
    <aside className="sidebar" onKeyDown={event => {
      if (event.key === 'Escape' && menu) { setMenu(false); menuButton.current?.focus() }
    }}>
      <Brand /><button type="button" className="menu-toggle" ref={menuButton} aria-expanded={menu} aria-controls="workspace-nav" onClick={() => setMenu(!menu)}>Menu</button>
      <div className={menu ? 'menu shown' : 'menu'} id="workspace-nav">
        <nav aria-label="Navegação principal">{nav.map(item)}</nav>
        <div className="identity"><strong>{viewer.name}</strong><small>{roles[viewer.role]}</small>
          <div className="actions">{toggle}<button type="button" className="quiet" onClick={async () => {
            try { await api('/logout', 'POST'); end() } catch (error) { setNotice(message(error)) }
          }}>Sair</button></div></div>
      </div>
    </aside>
    <main className="workspace" id="content" tabIndex={-1}>
      <header className="page-heading">
        <div>{['new', 'detail'].includes(page) && <button className="back quiet" onClick={() => go('ledger')}>← Voltar aos registros</button>}
          <h1 tabIndex={-1} ref={title}>{page === 'ledger' ? student ? 'Histórico do aluno' : ledgerTitle
            : page === 'classes' && viewer.role === 'teacher' ? 'Minhas turmas' : headings[page]}</h1>
          {page === 'accounts' && <p>Crie acessos, altere cargos ou encerre sessões.</p>}
        </div>
        {page === 'ledger' && (student
          ? <button onClick={() => { setStudent(''); go('students') }}>Voltar às matrículas</button>
          : <button className={viewer.role === 'teacher' ? 'primary' : 'secondary'} onClick={() => go('new')}>Nova ocorrência</button>)}
      </header>
      {notice && <p className="notice" role="status">{notice}</p>}
      {page === 'ledger' && <Ledger key={student} role={viewer.role} api={api} revision={revision} initialStudent={student} open={target => go('detail', target)} />}
      {page === 'new' && <NewIncident api={api} saved={target => { setRevision(revision + 1); go('detail', target); setNotice('Ocorrência registrada.') }} />}
      {page === 'detail' && <Incident api={api} id={id} viewer={viewer} onSave={text => { setRevision(revision + 1); setNotice(text) }} onDelete={() => { setRevision(revision + 1); go('ledger'); setNotice('Ocorrência eliminada.') }} />}
      {page === 'classes' && <Classes api={api} notify={setNotice} manage={viewer.role === 'office'} />}
      {page === 'students' && <Students api={api} notify={setNotice} history={studentId => { setStudent(studentId); go('ledger') }} />}
      {page === 'accounts' && <Accounts api={api} notify={setNotice} self={viewer.id} />}
      {page === 'settings' && <Settings api={api} notify={setNotice} />}
      {page === 'password' && <section className="sheet form-sheet">
        {viewer.must_change === 1 && <p>Defina uma nova senha para continuar.</p>}
        <Form action="Salvar nova senha" onSave={async data => {
          await api('/password', 'POST', { current: valueOf(data, 'current'), password: valueOf(data, 'password') })
          end('Senha alterada. Entre novamente.')
        }}><Input name="current" label="Senha atual" type="password" max={128} /><Input name="password" label="Nova senha" type="password" max={128} />
          <p className="hint">Use de 14 a 128 caracteres. Ao trocar a senha, você sai da conta em todos os dispositivos.</p></Form>
      </section>}
    </main>
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)
