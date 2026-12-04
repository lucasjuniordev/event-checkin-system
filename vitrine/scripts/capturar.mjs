// Prints 1600x1000 da vitrine para o portfólio, com os dados fictícios. Precisa da vitrine rodando
// (npx vite --port 5377) e do Edge (headless, pelo protocolo de depuração, sem dependência nova).
// Rode da pasta vitrine:  node scripts/capturar.mjs <pasta-de-saída>
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const BASE = process.env.BASE ?? 'http://localhost:5377'
const SAIDA = process.argv[2] ?? 'capturas'
const PORTA = 9336
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
// rola até o topo de uma seção da apresentação
const secao = (sel, dy = 0) => `(() => { const s = document.querySelector('${sel}'); scrollTo(0, s.offsetTop + ${dy}) })()`
const digitar = (t) => `(() => { const i = document.querySelector('.pt-busca input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '${t}'); i.dispatchEvent(new Event('input', { bubbles: true })) })()`
const entrar = `document.querySelector('.porta-lista .bt')?.click()`
// [arquivo, rota, script antes do print, espera em ms]
const TELAS = [
  ['controle-de-convidados', '/', null, 3500],
  ['convidados-porta', '/', entrar, 2600],
  ['convidados-portaria', '/#/portaria', null, 3500],
  ['convidados-busca', '/#/portaria', digitar('rafa'), 3500],
  ['convidados-app', '/', secao('#noite', -40), 3500],
  ['convidados-credenciais', '/', secao('.en-creds', -60), 2500],
  ['convidados-noite', '/', secao('.en-noite', -40), 2500],
]

mkdirSync(SAIDA, { recursive: true })
const perfil = mkdtempSync(join(tmpdir(), 'edge-nl-'))
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`, '--hide-scrollbars', '--mute-audio', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' })
try {
  let alvo
  for (let i = 0; i < 40 && !alvo; i++) {
    await espera(250)
    try {
      alvo = (await (await fetch(`http://127.0.0.1:${PORTA}/json/list`)).json()).find((t) => t.type === 'page')
    } catch { /* ainda subindo */ }
  }
  if (!alvo) throw new Error('Edge não abriu a porta de depuração')
  // uma aba nova por print: reusar a mesma aba trava o Edge headless ao sair de uma página com WebGL
  for (const [nome, rota, antes, ms] of TELAS) {
    const aba = await (await fetch(`http://127.0.0.1:${PORTA}/json/new?about:blank`, { method: 'PUT' })).json()
    const ws = new WebSocket(aba.webSocketDebuggerUrl)
    await new Promise((r) => ws.addEventListener('open', r, { once: true }))
    let id = 0
    const pendentes = new Map()
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pendentes.has(m.id)) { pendentes.get(m.id)(m); pendentes.delete(m.id) } })
    const cdp = (method, params = {}) => new Promise((r) => { const n = ++id; pendentes.set(n, r); ws.send(JSON.stringify({ id: n, method, params })) })
    await cdp('Page.enable')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false })
    await cdp('Page.navigate', { url: BASE + rota })
    await espera(2500)
    if (antes) await cdp('Runtime.evaluate', { expression: antes })
    await espera(ms)
    const { result } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 86 })
    writeFileSync(join(SAIDA, `${nome}.jpg`), Buffer.from(result.data, 'base64'))
    console.log('ok', nome)
    ws.close()
    await fetch(`http://127.0.0.1:${PORTA}/json/close/${aba.id}`)
  }
} finally {
  edge.kill()
  await espera(500)
  try { rmSync(perfil, { recursive: true, force: true }) } catch { /* o Edge ainda segura arquivos */ }
}
