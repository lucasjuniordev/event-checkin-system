import * as THREE from 'three'
import { COR, EVENTO, iniciais, type Cat } from './data'

/* A credencial em 3D: corpo com borda dourada, frente e verso desenhados em canvas, cordão violeta.
   Usada no topo da entrada (várias flutuando) e na portaria (a credencial de quem foi selecionado). */

export type Cracha = { nome: string; empresa: string; cat: Cat; mesa: string; chegou: string | null }

export const W = 1, H = 1.5, D = 0.035
const CW = 640, CH = 960

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r)
}

/** padrão de "código" estável para cada nome, só decorativo */
function codigo(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, texto: string) {
  let h = 2166136261
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const n = 9, cel = s / n
  ctx.fillStyle = '#f4f1ea'
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const canto = (i < 3 && j < 3) || (i < 3 && j > 5) || (i > 5 && j < 3)
    if (canto) continue
    h = Math.imul(h ^ (i * 31 + j), 2654435761) >>> 0
    if (h & 4) ctx.fillRect(x + j * cel, y + i * cel, cel - 2, cel - 2)
  }
  for (const [ci, cj] of [[0, 0], [0, 6], [6, 0]]) {
    ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = cel * 0.55
    ctx.strokeRect(x + cj * cel + cel * 0.3, y + ci * cel + cel * 0.3, cel * 2.4 - 2, cel * 2.4 - 2)
  }
}

function quebra(ctx: CanvasRenderingContext2D, texto: string, max: number) {
  const linhas: string[] = []; let atual = ''
  for (const p of texto.split(' ')) {
    const t = atual ? `${atual} ${p}` : p
    if (ctx.measureText(t).width > max && atual) { linhas.push(atual); atual = p } else atual = t
  }
  return [...linhas, atual].slice(0, 3)
}

export function frente(c: Cracha): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH
  const ctx = cv.getContext('2d')!
  const cor = COR[c.cat]
  // fundo noite com aurora no alto
  rr(ctx, 0, 0, CW, CH, 56); ctx.save(); ctx.clip()
  ctx.fillStyle = '#0d0b16'; ctx.fillRect(0, 0, CW, CH)
  const g = ctx.createRadialGradient(CW * 0.25, -40, 10, CW * 0.25, -40, CW * 1.1)
  g.addColorStop(0, 'rgba(139,108,255,.85)'); g.addColorStop(0.45, 'rgba(139,108,255,.18)'); g.addColorStop(1, 'rgba(139,108,255,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH)
  const g2 = ctx.createRadialGradient(CW, CH * 0.35, 10, CW, CH * 0.35, CW * 0.8)
  g2.addColorStop(0, 'rgba(240,198,116,.22)'); g2.addColorStop(1, 'rgba(240,198,116,0)')
  ctx.fillStyle = g2; ctx.fillRect(0, 0, CW, CH)
  // furo do cordão
  ctx.fillStyle = '#05040a'; rr(ctx, CW / 2 - 70, 44, 140, 26, 13); ctx.fill()
  // cabeçalho
  ctx.fillStyle = '#f0c674'; ctx.font = '600 22px "Geist Variable", sans-serif'
  ctx.letterSpacing = '6px'; ctx.fillText(EVENTO.nome.toUpperCase(), 56, 140); ctx.letterSpacing = '0px'
  ctx.fillStyle = 'rgba(244,241,234,.55)'; ctx.font = '400 22px "Geist Variable", sans-serif'
  ctx.fillText(`${EVENTO.local} · 12.12`, 56, 174)
  // selo com as iniciais
  ctx.beginPath(); ctx.arc(120, 290, 64, 0, Math.PI * 2); ctx.fillStyle = cor; ctx.fill()
  ctx.fillStyle = '#0d0b16'; ctx.font = '700 50px "Geist Variable", sans-serif'; ctx.textAlign = 'center'
  ctx.fillText(iniciais(c.nome), 120, 308); ctx.textAlign = 'left'
  // nome
  ctx.fillStyle = '#f4f1ea'; ctx.font = '400 86px "Instrument Serif", serif'
  const linhas = quebra(ctx, c.nome, CW - 112)
  linhas.forEach((l, i) => ctx.fillText(l, 56, 460 + i * 84))
  const y = 460 + (linhas.length - 1) * 84
  ctx.fillStyle = 'rgba(244,241,234,.65)'; ctx.font = '400 28px "Geist Variable", sans-serif'
  ctx.fillText(c.empresa, 56, y + 56)
  ctx.fillText(c.mesa, 56, y + 96)
  // código
  codigo(ctx, CW - 56 - 150, CH - 160 - 150 - 26, 150, c.nome)
  // faixa da categoria
  ctx.fillStyle = cor; ctx.fillRect(0, CH - 160, CW, 160)
  ctx.fillStyle = '#0d0b16'; ctx.font = '700 58px "Geist Variable", sans-serif'; ctx.letterSpacing = '10px'
  ctx.fillText(c.cat.toUpperCase(), 56, CH - 60); ctx.letterSpacing = '0px'
  // carimbo de entrada
  if (c.chegou) {
    ctx.save(); ctx.translate(CW * 0.66, CH * 0.3); ctx.rotate(-0.18)
    ctx.strokeStyle = '#f0c674'; ctx.lineWidth = 7; rr(ctx, -150, -62, 300, 124, 20); ctx.stroke()
    ctx.fillStyle = '#f0c674'; ctx.textAlign = 'center'
    ctx.font = '700 30px "Geist Variable", sans-serif'; ctx.letterSpacing = '8px'; ctx.fillText('ENTROU', 4, -8)
    ctx.letterSpacing = '2px'; ctx.font = '600 46px "Geist Variable", sans-serif'; ctx.fillText(c.chegou, 0, 42)
    ctx.restore()
  }
  ctx.restore()
  return cv
}

export function verso(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH
  const ctx = cv.getContext('2d')!
  rr(ctx, 0, 0, CW, CH, 56); ctx.save(); ctx.clip()
  const g = ctx.createLinearGradient(0, 0, CW, CH)
  g.addColorStop(0, '#1a1430'); g.addColorStop(1, '#09080f')
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH)
  ctx.strokeStyle = 'rgba(240,198,116,.18)'; ctx.lineWidth = 2
  for (let i = -CH; i < CW; i += 34) { ctx.beginPath(); ctx.moveTo(i, CH); ctx.lineTo(i + CH, 0); ctx.stroke() }
  ctx.fillStyle = '#05040a'; rr(ctx, CW / 2 - 70, 44, 140, 26, 13); ctx.fill()
  ctx.textAlign = 'center'; ctx.fillStyle = '#f4f1ea'
  ctx.font = 'italic 400 150px "Instrument Serif", serif'; ctx.fillText('na', CW / 2, CH / 2 - 10)
  ctx.font = '700 120px "Geist Variable", sans-serif'; ctx.fillText('lista', CW / 2, CH / 2 + 110)
  ctx.fillStyle = '#f0c674'; ctx.font = '600 24px "Geist Variable", sans-serif'; ctx.letterSpacing = '8px'
  ctx.fillText('REDE AURORA', CW / 2, CH - 90)
  ctx.restore()
  return cv
}

function cordaoTextura(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 1024
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#5b3fd6'; ctx.fillRect(0, 0, 64, 1024)
  ctx.fillStyle = '#7a5cff'; ctx.fillRect(0, 0, 6, 1024); ctx.fillRect(58, 0, 6, 1024)
  ctx.save(); ctx.translate(40, 0); ctx.rotate(Math.PI / 2)
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '700 26px "Geist Variable", sans-serif'; ctx.letterSpacing = '6px'
  for (let y = 20; y < 1024; y += 300) ctx.fillText('REDE AURORA', y, 0)
  ctx.restore()
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping
  return t
}

function corpo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape(), r = 0.085, w = W / 2, h = H / 2
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r)
  s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r)
  s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h)
  const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 10 })
  g.translate(0, 0, -D / 2)
  return g
}

const GEO = { corpo: null as THREE.ExtrudeGeometry | null, face: new THREE.PlaneGeometry(W - 0.002, H - 0.002) }
const OURO = new THREE.MeshPhysicalMaterial({ color: '#d9ad5b', metalness: 1, roughness: 0.28, clearcoat: 0.6 })
let VERSO: THREE.CanvasTexture | null = null

export function textura(cv: HTMLCanvasElement, renderer?: THREE.WebGLRenderer) {
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  if (renderer) t.anisotropy = renderer.capabilities.getMaxAnisotropy()
  return t
}

export type Badge = THREE.Group & { userData: { frente: THREE.MeshPhysicalMaterial } }

/** credencial pronta para a cena; com cordao, ganha a fita subindo do furo */
export function credencial(c: Cracha, opts: { cordao?: boolean; renderer?: THREE.WebGLRenderer } = {}): Badge {
  GEO.corpo ??= corpo()
  VERSO ??= textura(verso(), opts.renderer)
  const grupo = new THREE.Group() as Badge
  grupo.add(new THREE.Mesh(GEO.corpo, OURO))
  const mFrente = new THREE.MeshPhysicalMaterial({ map: textura(frente(c), opts.renderer), roughness: 0.55, clearcoat: 0.7, clearcoatRoughness: 0.22, transparent: true })
  const f = new THREE.Mesh(GEO.face, mFrente); f.position.z = D / 2 + 0.0135
  const mVerso = new THREE.MeshPhysicalMaterial({ map: VERSO, roughness: 0.5, clearcoat: 0.8, transparent: true })
  const v = new THREE.Mesh(GEO.face, mVerso); v.position.z = -D / 2 - 0.0135; v.rotation.y = Math.PI
  grupo.add(f, v)
  grupo.userData.frente = mFrente
  if (opts.cordao) {
    // presilha + fita que sobe e some do quadro
    const presilha = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 12, 24), OURO)
    presilha.position.set(0, H / 2 + 0.03, 0)
    const fitaT = cordaoTextura(); fitaT.repeat.set(1, 3)
    const fita = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 6), new THREE.MeshStandardMaterial({ map: fitaT, roughness: 0.8, side: THREE.DoubleSide }))
    fita.position.set(0, H / 2 + 0.09 + 3, 0)
    grupo.add(presilha, fita)
  }
  return grupo
}

/** redesenha a frente (por exemplo, ao dar entrada) sem refazer a malha */
export function atualizar(b: Badge, c: Cracha, renderer?: THREE.WebGLRenderer) {
  const antiga = b.userData.frente.map
  b.userData.frente.map = textura(frente(c), renderer)
  b.userData.frente.needsUpdate = true
  antiga?.dispose()
}

/** garante as fontes antes de desenhar no canvas */
export const fontes = () => Promise.all([
  document.fonts.load('400 86px "Instrument Serif"'),
  document.fonts.load('italic 400 86px "Instrument Serif"'),
  document.fonts.load('700 50px "Geist Variable"'),
]).catch(() => undefined)
