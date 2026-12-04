import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { credencial, fontes, atualizar, type Cracha } from './badge'
import { palco, semMovimento } from './Palco3D'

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
      camera.position.set(0, -0.18, 4.2)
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
