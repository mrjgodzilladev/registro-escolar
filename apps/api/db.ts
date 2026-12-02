import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

export const now = () => new Date().toISOString()
export function openDatabase(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON')
  db.function('fold_search', { deterministic: true }, value => String(value).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())
  const migrations = new URL('./migrations/', import.meta.url)

  function transaction<T>(work: () => T): T {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  transaction(() => {
    db.exec('CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY) STRICT')
    for (const file of readdirSync(migrations).sort()) {
      if (!/^\d+-[a-z-]+\.sql$/.test(file)) continue
      if (db.prepare('SELECT 1 FROM migrations WHERE name=?').get(file)) continue
      db.exec(readFileSync(new URL(file, migrations), 'utf8'))
      db.prepare('INSERT INTO migrations VALUES (?)').run(file)
    }
  })
  return {
    db, transaction,
    one<T>(sql: string, ...params: SQLInputValue[]) { return db.prepare(sql).get(...params) as T | undefined },
    all<T>(sql: string, ...params: SQLInputValue[]) { return db.prepare(sql).all(...params) as T[] },
    run(sql: string, ...params: SQLInputValue[]) { return db.prepare(sql).run(...params) },
    audit(actor: string | null, action: string, target: string | null = null) {
      db.prepare('INSERT INTO audit VALUES (?,?,?,?,?)').run(randomUUID(), actor, action, target, now())
    },
  }
}
export type Store = ReturnType<typeof openDatabase>
