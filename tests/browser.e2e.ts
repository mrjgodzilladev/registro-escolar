import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { fixture, origin, password } from './fixture.ts'

const driverOrigin = 'http://127.0.0.1:' + (process.env.E2E_DRIVER_PORT ?? '9515')
const elementId = 'element-6066-11e4-a52e-4f735466cecf'
type Element = Record<typeof elementId, string>

async function command<T>(path: string, data?: unknown, method = data === undefined ? 'GET' : 'POST'): Promise<T> {
  const response = await fetch(driverOrigin + path, {
    method, ...(data !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }),
    signal: AbortSignal.timeout(10000),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.value?.message?.split('\n')[0] ?? 'Falha no WebDriver.')
  return result.value
}
async function until<T>(condition: () => Promise<T>) {
  let failure: unknown
  for (let i = 0; i < 35; i++) {
    try { return await condition() } catch (error) { failure = error; await delay(110) }
  }
  throw failure
}

test('Chromium: professor, secretaria, direção e administração usam o fluxo real', { timeout: 90000 }, async t => {
  const f = await fixture({ web: true })
  t.after(() => f.app.close())
  await f.app.listen({ host: '127.0.0.1', port: 3000 })
  const driver = spawn(process.env.CHROMEDRIVER ?? 'chromedriver', ['--port=' + new URL(driverOrigin).port], { stdio: 'ignore' })
  t.after(() => { driver.kill() })
  let spawnError: Error | undefined
  driver.on('error', error => { spawnError = error })
  await until(async () => {
    if (spawnError) throw spawnError
    assert.equal((await command<{ ready: boolean }>('/status')).ready, true)
  })
  const options = {
    args: ['--headless', '--disable-dev-shm-usage', '--window-size=1280,1000'],
    ...(process.env.CHROMIUM_BIN && { binary: process.env.CHROMIUM_BIN }),
  }
  const { sessionId } = await command<{ sessionId: string }>('/session', { capabilities: { alwaysMatch: { browserName: 'chrome', 'goog:chromeOptions': options } } })
  const session = '/session/' + sessionId
  t.after(() => command(session, undefined, 'DELETE').catch(() => {}))
  const js = <T>(script: string, ...args: unknown[]) => command<T>(session + '/execute/sync', { script, args })
  const find = (using: string, value: string) => until(() => command<Element>(session + '/element', { using, value }))
  async function click(title: string) {
    const element = await find('xpath', `//button[normalize-space(.)=${JSON.stringify(title)}]`)
    await command(session + '/element/' + element[elementId] + '/click', {})
  }
  async function put(name: string, text: string) {
    const element = await find('css selector', `[name="${name}"]`)
    await command(session + '/element/' + element[elementId] + '/clear', {})
    await command(session + '/element/' + element[elementId] + '/value', { text })
  }
  async function select(name: string, text: string) {
    const element = await find('xpath', `//select[@name=${JSON.stringify(name)}]/option[normalize-space(.)=${JSON.stringify(text)}]`)
    await command(session + '/element/' + element[elementId] + '/click', {})
  }
  async function see(text: string) {
    await until(async () => assert.ok(await js<boolean>('return document.body.innerText.includes(arguments[0])', text), 'Texto esperado: ' + text))
  }
  async function login(user: string) {
    await put('login', user)
    await put('current', password)
    await click('Entrar')
  }
  await command(session + '/goog/cdp/execute', { cmd: 'Emulation.setEmulatedMedia', params: {
    features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }],
  } })
  await command(session + '/url', { url: origin })
  await put('login', 'office')
  await put('current', 'senha inválida')
  await click('Entrar')
  await see('Usuário ou senha inválidos')
  await login('office')
  await see('Registros recebidos')
  assert.equal(await js('return document.querySelector(".queue [aria-pressed=true]").textContent'), 'Recebidas')
  await click('Turmas')
  await click('Criar turma')
  await put('name', 'Turma Navegador')
  await put('grade', '7º ano')
  await click('Salvar turma')
  await see('Turma salva.')
  const view = await find('xpath', '//li[contains(.,"Turma Navegador")]//button[normalize-space(.)="Ver turma"]')
  await command(session + '/element/' + view[elementId] + '/click', {})
  await select('teacher', 'Professor Exemplo')
  await click('Salvar vínculo')
  await see('Vínculo atualizado.')
  await click('Alunos')
  await click('Cadastrar aluno')
  await put('name', 'Estudante Navegador')
  await put('code', 'FICTICIO-E2E')
  await select('classId', 'Turma Navegador')
  const enrollment = await find('css selector', 'form button[type="submit"]')
  await command(session + '/element/' + enrollment[elementId] + '/click', {})
  await see('Matrícula salva.')
  await click('Sair')

  await login('teacher')
  await see('Meus registros')
  assert.equal(await js('return document.querySelector(".queue") === null'), true)
  await click('Nova ocorrência')
  await select('classId', 'Turma Navegador')
  await select('student', 'Estudante Navegador')
  await select('category', 'Material escolar')
  const facts = '<b>O aluno pediu material para a atividade.</b>'
  await put('facts', facts)
  await click('Salvar ocorrência')
  await see('Ocorrência registrada.')
  await see(facts)
  assert.equal(await js('return document.querySelector(".written b") !== null'), false)
  await click('Tema escuro')
  assert.equal(await js('return document.documentElement.dataset.theme'), 'dark')
  await click('Tema claro')
  await click('← Voltar aos registros')
  await see('Estudante Navegador')
  const screenshots = process.env.E2E_SCREENSHOTS === '1'
  if (screenshots) mkdirSync('test-results/redesign', { recursive: true })
  for (const [width, height] of [[1920, 1080], [1440, 900], [768, 1024], [375, 812]]) {
    await command(session + '/goog/cdp/execute', {
      cmd: 'Emulation.setDeviceMetricsOverride', params: { width, height, deviceScaleFactor: 1, mobile: width < 800 },
    })
    assert.equal(await js('return document.documentElement.scrollWidth <= innerWidth'), true, `Largura ${width}`)
    if (screenshots) {
      const png = await command<string>(session + '/screenshot')
      writeFileSync(`test-results/redesign/professor-${width}x${height}.png`, Buffer.from(png, 'base64'))
    }
  }
  await click('Menu')
  await click('Sair')
  await command(session + '/goog/cdp/execute', { cmd: 'Emulation.clearDeviceMetricsOverride', params: {} })

  await login('director')
  await see('Nenhuma ocorrência nesta fila.')
  assert.equal(await js('return document.querySelector(".queue [aria-pressed=true]").textContent'), 'Em acompanhamento')
  await click('Todas')
  await put('q', 'Sem correspondência')
  await click('Buscar')
  await see('Nenhuma ocorrência encontrada.')
  await click('Limpar filtros')
  const row = await find('xpath', '//ul[@class="ledger"]//button[contains(.,"Estudante Navegador")]')
  await command(session + '/element/' + row[elementId] + '/click', {})
  const nextAction = await find('xpath', '//label[contains(.,"O que você quer registrar?")]/select/option[normalize-space(.)="Mudança de situação"]')
  await command(session + '/element/' + nextAction[elementId] + '/click', {})
  await put('body', 'A equipe irá verificar o encaminhamento.')
  await click('Salvar atualização')
  await see('Atualização registrada.')
  await see('Em análise')
  await click('Sair')

  await login('admin')
  await see('Contas individuais')
  assert.equal(await js('return document.querySelector(".queue, .ledger, .register-search") !== null'), false)
  await click('Criar conta')
  await put('name', 'Funcionário Navegador')
  await put('login', 'funcionario-e2e')
  const create = await find('css selector', 'form button[type="submit"]')
  await command(session + '/element/' + create[elementId] + '/click', {})
  await see('Senha provisória')
  await command(session + '/actions', { actions: [{ type: 'key', id: 'keyboard', actions: [
    { type: 'keyDown', value: '\uE004' }, { type: 'keyUp', value: '\uE004' },
  ] }] })
  assert.ok(await js('return document.activeElement instanceof HTMLElement && document.activeElement !== document.body'))
  assert.equal(await js('return getComputedStyle(document.querySelector("button")).transitionDuration'), '0s')
})
