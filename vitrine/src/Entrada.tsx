import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { CATS, seed, toMin, hhmm } from './data'
import { CredenciaisNoAr, CredencialViva } from './Credenciais3D'
import { Portaria } from './Portaria'
import { Logo } from './Logo'
import './entrada.css'

/* Apresentação "Uma noite na porta": a rolagem anda o relógio de 18:00 a 23:59 e a contagem de quem entrou.
   Fotos do Google Flow (sem rosto), credenciais em three.js e o próprio app rodando dentro da moldura. */

type Foto = 'entrada' | 'maos' | 'salao' | 'credenciais' | 'fim'
type Cap = { hora: string; tipo: 'hero' | 'foto' | 'tela' | 'cred' | 'fim'; foto?: Foto; luz?: number; foco?: string; titulo: string; texto?: string; itens?: string[]; quadro?: string }

const ROTEIRO: Cap[] = [
  { hora: '18:00', tipo: 'hero', titulo: 'Seu nome está na lista.', texto: 'O Na Lista é a portaria dos eventos da Rede Aurora: a lista inteira na mão de quem está na porta, com busca, entrada num toque e a contagem da noite ao vivo.' },
  { hora: '18:50', tipo: 'foto', foto: 'entrada', foco: '50% 60%', titulo: 'A porta abre às 19h. A fila chega antes.', texto: '480 convidados, seis credenciais e uma recepção só.' },
  { hora: '19:10', tipo: 'tela', foto: 'entrada', luz: 0.22, quadro: 'lista', titulo: 'Achou antes de terminar de digitar.', texto: 'A busca ignora acento e procura por nome, empresa ou mesa.', itens: ['Índice de A a Z para a lista inteira', 'Enter dá entrada no nome escolhido'] },
  { hora: '19:40', tipo: 'foto', foto: 'maos', foco: '45% 50%', titulo: 'Um toque, e a pessoa entra.', texto: 'O horário fica registrado na hora. Errou? Desfaz no próprio aviso.' },
  { hora: '20:10', tipo: 'cred', foto: 'maos', luz: 0.16, titulo: 'Cada credencial conta quem chegou.', texto: 'Categoria, mesa e o recado de quem está na sua frente: acompanhante, acesso pela rampa, entrevista no tapete.', itens: ['VIP, Elenco, Imprensa, Patrocínio, Convidado e Equipe', 'Carimbo dourado com a hora da entrada'] },
  { hora: '20:45', tipo: 'foto', foto: 'salao', foco: '50% 40%', titulo: 'Lá dentro, a noite se conta sozinha.' },
  { hora: '21:15', tipo: 'tela', foto: 'salao', luz: 0.2, quadro: 'painel', titulo: 'O painel da noite.', texto: 'Quantos já entraram, o pico de chegadas e quem ainda falta, por credencial.', itens: ['Chegadas a cada 15 minutos', 'Últimas entradas em tempo real'] },
  { hora: '21:50', tipo: 'foto', foto: 'credenciais', foco: '40% 50%', titulo: 'Planilha entra, PDF sai.', texto: 'Importe a lista do Excel antes do evento e salve o PDF dos presentes quando a porta fechar.' },
  { hora: '23:59', tipo: 'fim', foto: 'fim', foco: '50% 55%', luz: 0.42, titulo: 'A festa acabou.\nA lista fechou certinha.' },
]
const INI = toMin('18:00'), FIM = toMin('23:59')
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export function Entrada() {
  const lista = useMemo(seed, [])
  // as credenciais da abertura: uma de cada categoria primeiro, depois as outras
  const pessoas = useMemo(() => {
    const um = CATS.map((c) => lista.find((g) => g.cat === c)!)
    return [...um, ...lista.filter((g) => g.cat !== 'Equipe').slice(40, 46)].map((g) => ({ ...g, chegou: null }))
  }, [lista])
  const chegadas = useMemo(() => lista.filter((g) => g.chegou).map((g) => toMin(g.chegou!)).sort((a, b) => a - b), [lista])
  const destaque = useMemo(() => ['VIP', 'Imprensa', 'Elenco', 'Patrocínio'].map((c) => lista.find((g) => g.cat === c && g.obs) ?? lista.find((g) => g.cat === c)!), [lista])
  const [vez, setVez] = useState(0)
  useEffect(() => { const t = setInterval(() => setVez((v) => v + 1), 2800); return () => clearInterval(t) }, [])
  const naVez = destaque[vez % destaque.length]
  // a moldura mostra a busca sendo digitada quando o capítulo da lista está na tela
  const [quadro, setQuadro] = useState('')
  const [digitado, setDigitado] = useState('')
  useEffect(() => {
    if (quadro !== 'lista') { setDigitado(''); return }
    const alvo = 'cami'; let i = 0
    const t = setInterval(() => { i++; setDigitado(alvo.slice(0, i)); if (i >= alvo.length) clearInterval(t) }, 320)
    return () => clearInterval(t)
  }, [quadro])

  const secoes = useRef<(HTMLElement | null)[]>([])
  const camadas = useRef<(HTMLDivElement | null)[]>([])
  const moldura = useRef<HTMLDivElement>(null)
  const relogio = useRef<HTMLSpanElement>(null)
  const contador = useRef<HTMLSpanElement>(null)
  const trilho = useRef<HTMLSpanElement>(null)
  const fuga = useRef(0)

  useEffect(() => {
    let raf = 0
    const passo = () => {
      raf = 0
      const meio = innerHeight * 0.5
      // posição contínua no roteiro: capítulo i + quanto dele já passou
      let pos = 0
      secoes.current.forEach((s, i) => {
        if (!s) return
        const r = s.getBoundingClientRect()
        const p = clamp((meio - r.top) / r.height)
        s.style.setProperty('--p', p.toFixed(4))
        if (r.top <= meio) pos = i + p
      })
      fuga.current = clamp(pos / 0.9)
      camadas.current.forEach((c, i) => {
        if (!c) return
        const d = Math.abs(pos - (i + 0.5))
        const o = clamp(1 - (d - 0.45) / 0.22)
        c.style.opacity = o.toFixed(3)
        c.style.setProperty('--z', (1.12 - clamp(pos - i) * 0.1).toFixed(4))
      })
      // a moldura com o app aparece nos capítulos "tela"
      const telas = ROTEIRO.map((c, i) => (c.tipo === 'tela' ? i : -1)).filter((i) => i >= 0)
      const perto = telas.reduce((a, i) => (Math.abs(pos - (i + 0.5)) < Math.abs(pos - (a + 0.5)) ? i : a), telas[0])
      const m = moldura.current
      if (m) {
        const d = Math.abs(pos - (perto + 0.5))
        m.style.opacity = clamp(1 - (d - 0.32) / 0.16).toFixed(3)
        m.dataset.quadro = ROTEIRO[perto].quadro
        setQuadro(d < 0.45 ? ROTEIRO[perto].quadro ?? '' : '')
        m.style.setProperty('--sobe', `${(pos - (perto + 0.5)) * -60}px`)
      }
      // relógio e contagem
      const i = Math.min(ROTEIRO.length - 1, Math.floor(pos)), t = pos - i
      const a = toMin(ROTEIRO[i].hora), b = i + 1 < ROTEIRO.length ? toMin(ROTEIRO[i + 1].hora) : FIM
      const min = Math.min(FIM, lerp(a, b, clamp(t)))
      if (relogio.current) relogio.current.textContent = hhmm(min)
      if (contador.current) {
        let n = 0; while (n < chegadas.length && chegadas[n] <= min) n++
        contador.current.textContent = String(n)
      }
      if (trilho.current) trilho.current.style.width = `${((min - INI) / (FIM - INI)) * 100}%`
    }
    const pedir = () => { if (!raf) raf = requestAnimationFrame(passo) }
    passo()
    addEventListener('scroll', pedir, { passive: true }); addEventListener('resize', pedir)
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', pedir); removeEventListener('resize', pedir) }
  }, [chegadas])

  return (
    <div className="en">
      <header className="en-top">
        <a href="#/" aria-label="Na Lista, início"><Logo /></a>
        <span className="en-marca">uma ferramenta da <b>Rede Aurora</b></span>
        <a className="bt bt-claro" href="#/portaria">Abrir a portaria</a>
      </header>

      <div className="en-palco" aria-hidden="true">
        <div className="en-aurora" />
        {ROTEIRO.map((c, i) => (
          <div key={i} ref={(el) => { camadas.current[i] = el }} className="en-foto"
            style={{ '--luz': c.luz ?? 0.85, '--foco': c.foco ?? '50% 50%', ...(c.foto ? { '--img': `image-set(url(/fotos/${c.foto}-1280.webp) 1x, url(/fotos/${c.foto}-2560.webp) 2x)` } : {}) } as CSSProperties} />
        ))}
        <CredenciaisNoAr pessoas={pessoas} fuga={fuga} />
        <div className="en-moldura" ref={moldura}>
          <div className="en-janela"><Portaria vitrine buscaDemo={digitado} /></div>
        </div>
        <div className="en-veu" />
      </div>

      <main>
        {ROTEIRO.map((c, i) => (
          <section key={i} ref={(el) => { secoes.current[i] = el }} className={`cap cap-${c.tipo}`}>
            <div className="cap-in">
              <div className="cap-txt">
                {c.tipo === 'hero' && <p className="sobre">Controle de convidados da Rede Aurora</p>}
                {c.tipo !== 'hero' && c.tipo !== 'foto' && <p className="sobre">{c.hora}</p>}
                {c.tipo === 'hero' ? <h1>{c.titulo}</h1> : <h2>{c.titulo}</h2>}
                {c.texto && <p className="texto">{c.texto}</p>}
                {c.itens && <ul>{c.itens.map((t) => <li key={t}>{t}</li>)}</ul>}
                {c.tipo === 'hero' && <div className="cap-cta"><a className="bt bt-ouro bt-g" href="#/portaria">Abrir a portaria</a><span className="rola">Role para ver a noite</span></div>}
                {c.tipo === 'fim' && (
                  <>
                    <div className="cap-cta"><a className="bt bt-ouro bt-g" href="#/portaria">Abrir a portaria</a></div>
                    <p className="aviso">Demonstração com dados fictícios. A Rede Aurora e o Prêmio Aurora não existem; as fotos foram geradas por IA.</p>
                  </>
                )}
              </div>
              {c.tipo === 'cred' && <div className="cap-3d"><CredencialViva pessoa={naVez} /></div>}
            </div>
          </section>
        ))}
      </main>

      <footer className="en-barra">
        <span className="hora" ref={relogio}>18:00</span>
        <span className="conta"><b ref={contador}>0</b> de {lista.length} já entraram</span>
        <span className="linha">
          <span className="feito" ref={trilho} />
          {['19:00', '21:00', '23:00'].map((h) => <i key={h} style={{ left: `${((toMin(h) - INI) / (FIM - INI)) * 100}%` }}>{h.slice(0, 2)}h</i>)}
        </span>
        <span className="ficticio">Dados fictícios</span>
      </footer>
    </div>
  )
}
