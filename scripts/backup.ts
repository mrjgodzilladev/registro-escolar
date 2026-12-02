import { DatabaseSync, backup } from 'node:sqlite'
import { join, resolve } from 'node:path'
import { existsSync, renameSync } from 'node:fs'
import { blankDirectory, dbPath } from './paths.ts'

export function validateSnapshot(db: DatabaseSync) {
  if (db.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok'
    || db.prepare('PRAGMA foreign_key_check').get()
    || !db.prepare("SELECT name FROM migrations WHERE name='001-initial.sql'").get()) {
    throw new Error('Banco incompatível ou inconsistente.')
  }
}

export async function snapshot(sourcePath: string, directory: string, restore = false) {
  if (!existsSync(sourcePath)) throw new Error('Banco de origem não encontrado.')
  const source = new DatabaseSync(sourcePath, { readOnly: true })
  try {
    validateSnapshot(source)
    const targetPath = join(blankDirectory(directory), 'registro.sqlite')
    const partial = targetPath + '.partial'
    await backup(source, partial)
    const target = new DatabaseSync(partial)
    try {
      target.exec('PRAGMA foreign_keys=ON')
      validateSnapshot(target)
      if (restore) target.exec('DELETE FROM sessions; PRAGMA wal_checkpoint(TRUNCATE)')
    } finally { target.close() }
    renameSync(partial, targetPath)
    return targetPath
  } finally { source.close() }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  process.umask(0o077)
  const [action, first, second] = process.argv.slice(2)
  if (action === 'create' && first && !second) console.info(await snapshot(dbPath(), first))
  else if (action === 'restore' && first && second) console.info(await snapshot(resolve(first), second, true))
  else throw new Error('Uso: npm run backup -- create DIRETORIO_NOVO | restore ARQUIVO DIRETORIO_NOVO')
}
