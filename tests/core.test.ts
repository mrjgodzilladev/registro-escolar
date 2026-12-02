import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allowed, transitions } from '../packages/shared/domain.ts'
import { csvCell, hashPassword, verifyPassword, fields } from '../apps/api/security.ts'

test('matriz de permissões e transições negam operações fora do papel', () => {
  assert.equal(allowed('admin', 'incidents'), false)
  assert.equal(allowed('teacher', 'accounts'), false)
  assert.equal(allowed('office', 'decide'), false)
  assert.equal(allowed('director', 'decide'), true)
  assert.deepEqual(transitions.closed, ['review'])
})
test('hash com sal individual e verificação de senha', async () => {
  const first = await hashPassword('senha fictícia para teste')
  assert.notEqual(first, await hashPassword('senha fictícia para teste'))
  assert.equal(await verifyPassword('senha fictícia para teste', first), true)
  assert.equal(await verifyPassword('senha divergente', first), false)
})
test('CSV escapa aspas e neutraliza prefixos de fórmula', () => {
  for (const value of ['=1', '+1', '-1', '@a', '  =1', '\tTexto', '\rTexto']) {
    assert.equal(csvCell(value), `"'${value}"`)
  }
  assert.equal(csvCell('Turma "A"'), '"Turma ""A"""')
  assert.throws(() => fields({ name: 'Exemplo', hidden: true }, 'name'))
})
