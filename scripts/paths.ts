import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'

export const dbPath = () => resolve(process.env.DB_PATH ?? 'data/registro.sqlite')
export function blankDirectory(path: string) {
  const absolute = resolve(path)
  if (existsSync(absolute)) throw new Error('Escolha um diretório novo.')
  mkdirSync(absolute, { mode: 0o700 })
  return absolute
}
export const demoRoot = resolve(tmpdir(), 'registro-escolar-demo-')
