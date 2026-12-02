import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Role, State } from '../../../packages/shared/domain.ts'
export type Viewer = { id: string; name: string; role: Role; must_change: number }
export type Class = { id: string; name: string; grade: string; shift: string; year: number; archived: number }
export type Student = { id: string; name: string; code: string | null; classId: string | null; archived: number }
export type Category = { id: string; name: string; active: number }
export type Item = { id: string; studentName: string; className: string; authorName: string; categoryName: string; state: State; created: string; happened: string }
export type Api = <T>(path: string, method?: string, data?: unknown) => Promise<T>
export const dateTime = (date: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(date))
export function localTime(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export function message(error: unknown) {
  return error instanceof Error ? error.message : 'Não foi possível concluir. Tente novamente.'
}
export function makeApi(csrf: () => string, expire: () => void): Api {
  return async (path, method = 'GET', data) => {
    let response: Response
    try {
      response = await fetch('/api' + path, {
        method, cache: 'no-store',
        ...(method !== 'GET' && { headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf() }, body: JSON.stringify(data ?? {}) }),
      })
    } catch {
      throw new Error('A conexão caiu. Confira a rede e tente de novo.')
    }
    if (response.status === 401 && !['/login', '/me'].includes(path)) expire()
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? 'Não foi possível concluir.')
    return response.headers.get('Content-Type')?.startsWith('text/csv') ? await response.text() : await response.json()
  }
}
export function useData<T>(api: Api, path: string | null, revision = 0) {
  const [result, setResult] = useState<{ key: string; value?: T; error?: string }>()
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify([path, revision, attempt])
  useEffect(() => {
    if (!path) return
    let live = true
    api<T>(path).then(
      value => { if (live) setResult({ key, value }) },
      error => { if (live) setResult({ key, error: message(error) }) },
    )
    return () => { live = false }
  }, [api, path, key])
  return { value: result?.key === key ? result.value : undefined, error: result?.key === key ? result.error : undefined,
    retry: () => setAttempt(value => value + 1) }
}
export function Form({ children, action, onSave, className, busyLabel = 'Aguarde…', afterSubmit }: {
  children: ReactNode; action: string; onSave: (data: FormData) => Promise<void>; className?: string; busyLabel?: string; afterSubmit?: ReactNode
}) {
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errorRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (error) errorRef.current?.focus() }, [error])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const data = new FormData(event.currentTarget)
    pending.current = true
    setBusy(true)
    setError('')
    try { await onSave(data) } catch (failure) { setError(message(failure)) }
    finally { pending.current = false; setBusy(false) }
  }
  return <form className={className} onSubmit={submit} aria-busy={busy}>
    <fieldset disabled={busy}>{children}<button className="primary" type="submit">{busy ? busyLabel : action}</button>{afterSubmit}</fieldset>
    {error && <p className="error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}
  </form>
}
export function Input({ label, name, type = 'text', optional = false, value, max = 100, placeholder }: {
  label: string; name: string; type?: string; optional?: boolean; value?: string | number; max?: number; placeholder?: string
}) {
  return <label>{label}<input name={name} type={type} required={!optional} defaultValue={value} maxLength={max} placeholder={placeholder}
    autoComplete={name === 'login' ? 'username' : name === 'current' ? 'current-password' : type === 'password' ? 'new-password' : undefined} /></label>
}
export const valueOf = (data: FormData, name: string) => String(data.get(name) ?? '')
export function Pager({ page, more, change }: { page: number; more: boolean; change: (page: number) => void }) {
  if (page === 1 && !more) return null
  return <nav className="pager" aria-label="Paginação">
    <button type="button" disabled={page === 1} onClick={() => change(page - 1)}>Anterior</button>
    <span>Página {page}</span>
    <button type="button" disabled={!more} onClick={() => change(page + 1)}>Próxima</button>
  </nav>
}
export function Loading({ error, retry }: { error?: string; retry: () => void }) {
  return error ? <div role="alert" className="empty"><p>{error}</p><button type="button" onClick={retry}>Tentar novamente</button></div>
    : <p className="empty" role="status">Carregando…</p>
}
export function Picker<T extends { id: string; name: string }>({ api, path, name, label, include = () => true, initial = '', placeholder = 'Selecione', optional = false, onPick, search }: {
  api: Api; path: string; name: string; label: string; include?: (item: T) => boolean; initial?: string;
  placeholder?: string; optional?: boolean; onPick?: (id: string) => void; search?: string
}) {
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<{ id: string; name: string }>()
  const join = path.includes('?') ? '&' : '?'
  const data = useData<T[]>(api, path + join + 'page=' + page + (query ? '&q=' + encodeURIComponent(query) : ''))
  const items = data.value?.slice(0, 50).filter(include) ?? []
  const saved = selected ?? (initial && !items.some(item => item.id === initial) ? { id: initial, name: 'Seleção atual' } : undefined)
  return <div className="picker">
    <label>{label}<select name={name} required={!optional} value={selected?.id ?? initial} onChange={event => {
      const id = event.target.value
      setSelected({ id, name: items.find(item => item.id === id)?.name ?? placeholder })
      onPick?.(id)
    }}>
      <option value="">{placeholder}</option>
      {saved && saved.id && !items.some(item => item.id === saved.id) && <option value={saved.id}>{saved.name}</option>}
      {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    {search && <details className="picker-search">
      <summary>{search}</summary>
      <label>Nome<input type="search" value={query} maxLength={100} onChange={event => { setPage(1); setQuery(event.target.value) }} /></label>
    </details>}
    {!data.value ? <Loading error={data.error} retry={data.retry} /> : <Pager page={page} more={data.value.length > 50} change={setPage} />}
  </div>
}
export function Confirm({ question, action, onConfirm, onClose, children }: {
  question: string; action: string; onConfirm: (data: FormData) => Promise<void>; onClose: () => void; children?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} onClose={onClose} aria-labelledby="confirmation-title">
    <h2 id="confirmation-title">{question}</h2>
    <Form action={action} onSave={async data => { await onConfirm(data); dialog.current?.close() }}>
      {children}<button type="button" onClick={() => dialog.current?.close()}>Cancelar</button>
    </Form>
  </dialog>
}
