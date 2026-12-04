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
// rola até o meio do capítulo n (cada capítulo tem a sua seção)
const capitulo = (n, p = 0.5) => `(() => { const s = document.querySelectorAll('section.cap')[${n}]; scrollTo(0, s.offsetTop + s.offsetHeight * ${p} - innerHeight / 2) })()`
const digitar = (t) => `(() => { const i = document.querySelector('.pt-busca input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '${t}'); i.dispatchEvent(new Event('input', { bubbles: true })) })()`
// [arquivo, rota, script antes do print, espera em ms]
const TELAS = [
  ['controle-de-convidados', '/', null, 4500],
  ['convidados-portaria', '/#/portaria', null, 4000],
  ['convidados-busca', '/#/portaria', digitar('rafa'), 4000],
  ['convidados-lista', '/', capitulo(2), 5000],
  ['convidados-credencial', '/', capitulo(4, 0.42), 2600],
  ['convidados-noite', '/', capitulo(5), 2500],
  ['convidados-fim', '/', capitulo(8, 0.75), 2500],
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
  const ws = new WebSocket(alvo.webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener('open', r, { once: true }))
  let id = 0
  const pendentes = new Map()
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pendentes.has(m.id)) { pendentes.get(m.id)(m); pendentes.delete(m.id) } })
  const cdp = (method, params = {}) => new Promise((r) => { const n = ++id; pendentes.set(n, r); ws.send(JSON.stringify({ id: n, method, params })) })
  await cdp('Page.enable')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false })
  for (const [nome, rota, antes, ms] of TELAS) {
    await cdp('Page.navigate', { url: 'about:blank' })
    await cdp('Page.navigate', { url: BASE + rota })
    await espera(2500)
    if (antes) await cdp('Runtime.evaluate', { expression: antes })
    await espera(ms)
    const { result } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 86 })
    writeFileSync(join(SAIDA, `${nome}.jpg`), Buffer.from(result.data, 'base64'))
    console.log('ok', nome)
  }
  ws.close()
} finally {
  edge.kill()
  await espera(500)
  try { rmSync(perfil, { recursive: true, force: true }) } catch { /* o Edge ainda segura arquivos */ }
}
