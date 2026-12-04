import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { credencial, fontes, atualizar, type Badge, type Cracha } from './badge'
import { palco, semMovimento } from './Palco3D'

/* Abertura: credenciais de verdade (da lista fictícia) girando no escuro, com poeira dourada.
   `fuga` (0 a 1) vem da rolagem: as credenciais abrem caminho e somem. */
export function CredenciaisNoAr({ pessoas, fuga }: { pessoas: Cracha[]; fuga: { current: number } }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current!
    let p: ReturnType<typeof palco> | null = null, vivo = true
    fontes().then(() => {
      if (!vivo) return
      p = palco(el, 30)
      const { scene, camera, renderer } = p
      camera.position.set(0, 0, 9)
      const quietos = semMovimento()
      // posições pensadas: o título fica à esquerda, as credenciais respiram à direita e no fundo
      const lugares: [number, number, number][] = [
        [2.5, 0.1, 0.4], [4.4, -1.5, -1.2], [0.9, -2.3, -2.2], [5.0, 1.8, -2.6], [2.3, 2.6, -3.8], [-0.3, 2.5, -5.5],
        [6.8, -0.2, -4.5], [0.9, 0.4, -7], [-4, -2.6, -6], [8.4, 3, -8], [-7, 2.2, -9], [3.5, -3.3, -6.5],
      ]
      const cards: { b: Badge; base: THREE.Vector3; giro: THREE.Vector3; fase: number }[] = []
      lugares.forEach((pos, i) => {
        const c = pessoas[i % pessoas.length]
        const b = credencial(c, { renderer })
        const base = new THREE.Vector3(...pos)
        b.position.copy(base)
        b.rotation.set((Math.random() - 0.5) * 0.5, i === 0 ? -0.35 : -0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.45)
        if (i === 0) b.scale.setScalar(1.45)
        scene.add(b)
        cards.push({ b, base, giro: new THREE.Vector3(Math.random() * 0.2 - 0.1, i === 0 ? 0 : 0.1 + Math.random() * 0.16, Math.random() * 0.1 - 0.05), fase: Math.random() * 6.28 })
      })
      // a primeira ganha o carimbo depois de um instante: alguém acabou de entrar
      const t1 = setTimeout(() => atualizar(cards[0].b, { ...pessoas[0], chegou: '19:02' }, renderer), 1600)

      // poeira dourada
      const n = 900, pos = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.3) * 22; pos[i * 3 + 1] = (Math.random() - 0.5) * 12; pos[i * 3 + 2] = -Math.random() * 14 + 2 }
      const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      const pontos = new THREE.Points(gp, new THREE.PointsMaterial({ color: '#f0c674', size: 0.035, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }))
      scene.add(pontos)

      const mouse = new THREE.Vector2(), alvo = new THREE.Vector2()
      const onMove = (e: PointerEvent) => alvo.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5)
      addEventListener('pointermove', onMove)
      p.quadro((t, dt) => {
        mouse.lerp(alvo, 1 - Math.exp(-dt * 3))
        const f = fuga.current
        camera.position.set(mouse.x * 0.45, -mouse.y * 0.3, 9 - f * 4)
        camera.lookAt(0.8, 0, 0)
        for (const c of cards) {
          const k = quietos ? 0 : 1
          c.b.position.set(c.base.x + c.base.x * f * 0.6, c.base.y + Math.sin(t * 0.6 + c.fase) * 0.12 * k + c.base.y * f * 0.5, c.base.z)
          c.b.rotation.y += c.giro.y * dt * k
          c.b.rotation.x = Math.sin(t * 0.4 + c.fase) * 0.25 * k
        }
        pontos.rotation.y = t * 0.01 * (quietos ? 0 : 1)
        el.style.opacity = String(1 - Math.min(1, f * 1.4))
      })
      p.desmontar = ((d) => () => { clearTimeout(t1); removeEventListener('pointermove', onMove); d() })(p.desmontar)
    })
    return () => { vivo = false; p?.desmontar() }
  }, [pessoas, fuga])
  return <div ref={host} className="tres" aria-hidden="true" />
}

/* Portaria: a credencial de quem está selecionado, pendurada no cordão. Balança com o mouse e gira ao trocar ou dar entrada. */
export function CredencialViva({ pessoa }: { pessoa: Cracha | null }) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<{ mostrar: (c: Cracha) => void } | null>(null)
  const ultima = useRef<Cracha | null>(null)

  useEffect(() => {
    const el = host.current!
    let p: ReturnType<typeof palco> | null = null, vivo = true
    fontes().then(() => {
      if (!vivo) return
      p = palco(el, 26)
      const { scene, camera, renderer } = p
      camera.position.set(0, -0.18, 5.1)
      const pivo = new THREE.Group(); pivo.position.y = 1.7; scene.add(pivo)
      const vazio = { nome: 'Selecione um nome', empresa: 'Rede Aurora', cat: 'Convidado' as const, mesa: '—', chegou: null }
      const b = credencial(ultima.current ?? vazio, { cordao: true, renderer })
      b.position.y = -1.7 - 0.1; pivo.add(b)
      const quietos = semMovimento()
      let giro = 0, giroAlvo = 0, pendente: Cracha | null = null, trocou = true
      api.current = {
        mostrar(c) {
          pendente = c
          // próxima volta inteira a partir de agora: trocas rápidas não acumulam voltas e a frente sempre para de frente
          giroAlvo = Math.ceil((giro + Math.PI * 1.5) / (Math.PI * 2)) * Math.PI * 2; trocou = false
          if (quietos) { atualizar(b, c, renderer); pendente = null; trocou = true }
        },
      }
      let alvoX = 0, x = 0, vx = 0
      const onMove = (e: PointerEvent) => { const r = el.getBoundingClientRect(); alvoX = ((e.clientX - r.left) / r.width - 0.5) * 0.5 }
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerleave', () => { alvoX = 0 })
      p.quadro((t, dt) => {
        // pêndulo amortecido
        vx += ((alvoX - x) * 18 - vx * 3.2) * dt; x += vx * dt
        pivo.rotation.z = quietos ? 0 : x * 0.35 + Math.sin(t * 0.9) * 0.02
        // giro de troca: troca a arte quando a frente está de costas para a câmera
        giro += (giroAlvo - giro) * (1 - Math.exp(-dt * 4.2))
        if (!trocou && giroAlvo - giro < Math.PI * 1.1 && pendente) { atualizar(b, pendente, renderer); pendente = null; trocou = true }
        b.rotation.y = giro + (quietos ? 0 : Math.sin(t * 0.7) * 0.18 - x * 0.6)
      })
    })
    return () => { vivo = false; api.current = null; p?.desmontar() }
  }, [])

  const chave = pessoa ? `${pessoa.nome}|${pessoa.chegou}` : ''
  useEffect(() => {
    if (!pessoa) return
    ultima.current = pessoa
    api.current?.mostrar(pessoa)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return <div ref={host} className="tres" aria-hidden="true" />
}
