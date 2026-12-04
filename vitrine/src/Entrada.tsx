import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { CATS, COR, EVENTO, hTexto, norm, type Guest } from './data'
import { agora, useGuests } from './store'
import { fontes, frente } from './badge'
import { CredencialViva } from './Credenciais3D'
import { Portaria } from './Portaria'
import { Logo } from './Logo'
import './entrada.css'

/* Apresentação sem roteiro de rolagem: a porta de teste no topo (achar um nome e dar entrada),
   a portaria de verdade logo abaixo, as seis credenciais e a noite em três horários. */

const NOITE = [
  { hora: '18h', titulo: 'A planilha entra.', texto: 'Importe a lista do Excel. Basta a coluna Nome; empresa, mesa e credencial vêm juntas, se estiverem na planilha.' },
  { hora: '19h', titulo: 'A porta abre.', texto: 'A busca ignora acentos, o Enter dá entrada e quem não está na lista é cadastrado na hora.' },
  { hora: '23h59', titulo: 'O PDF sai.', texto: 'Quando a porta fecha, a lista dos presentes vira um PDF com o horário de cada entrada.' },
]

export function Entrada() {
  const { guests, marcar } = useGuests()
  const dentro = guests.filter((g) => g.chegou).length
  const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="en">
      <header className="en-top container">
        <a href="#/" aria-label="Na Lista, início"><Logo /></a>
        <span className="en-marca">uma ferramenta da Rede Aurora</span>
        <a className="bt bt-fantasma" href="#/portaria">Abrir a portaria</a>
      </header>

      <main>
        <section className="en-hero container" aria-labelledby="en-h1">
          <div className="en-hero-txt">
            <h1 id="en-h1">Seu nome está na lista.</h1>
            <p className="en-lead">A lista inteira na mão de quem recebe, com entrada num toque.</p>
            <div className="en-cta">
              <a className="bt bt-ouro bt-g" href="#/portaria">Abrir a portaria</a>
              <button className="lk" onClick={() => irPara('noite')}>Ver a portaria inteira</button>
            </div>
            <p className="en-conta"><b>{dentro}</b> de {guests.length} convidados já entraram no {EVENTO.nome}</p>
          </div>
          <PortaDeTeste guests={guests} marcar={marcar} />
        </section>

        <section id="noite" className="en-app container" aria-labelledby="en-app-t">
          <div className="en-cab">
            <h2 id="en-app-t">A noite inteira numa tela.</h2>
            <p>É o app de verdade, aqui dentro: busque, filtre por credencial, dê entrada e veja o painel mudar.</p>
          </div>
          <div className="en-janela"><Portaria vitrine /></div>
        </section>

        <Credenciais guests={guests} />

        <section className="en-noite container" aria-labelledby="en-noite-t">
          <h2 id="en-noite-t">Da planilha ao PDF.</h2>
          <ol>
            {NOITE.map((n) => (
              <li key={n.hora}>
                <time>{n.hora}</time>
                <h3>{n.titulo}</h3>
                <p>{n.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="en-fim container" aria-labelledby="en-fim-t">
          <figure className="en-fim-foto">
            <img src="/fotos/fim-1280.webp" srcSet="/fotos/fim-1280.webp 1280w, /fotos/fim-2560.webp 2560w" sizes="(max-width: 85rem) 100vw, 1248px"
              width={1280} height={714} loading="lazy" alt="Tapete vermelho com confete dourado na saída do pavilhão, à noite, depois da festa" />
          </figure>
          <div className="en-fim-txt">
            <h2 id="en-fim-t">A festa acabou.<br />A lista fechou certinha.</h2>
            <a className="bt bt-ouro bt-g" href="#/portaria">Abrir a portaria</a>
          </div>
        </section>
      </main>

      <footer className="en-pe container">
        <Logo />
        <p>Esta é uma réplica não fiel do sistema de controle de convidados que desenvolvi para os eventos da Record Brasília. Para a demonstração, ele ganhou outra marca e dados inventados: a Rede Aurora, o Prêmio Aurora e os convidados não existem. Tudo fica salvo só neste navegador, e a foto foi gerada por IA no Google Flow.</p>
      </footer>
    </div>
  )
}

/** A assinatura da página: ache alguém, veja a credencial e dê entrada. Mexe na mesma lista da portaria. */
function PortaDeTeste({ guests, marcar }: { guests: Guest[]; marcar: (id: string, h: string | null) => void }) {
  const [busca, setBusca] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const q = norm(busca.trim())
  // sem busca, sugere uma pessoa de cada credencial que ainda não entrou (de preferência com recado);
  // a sugestão fica fixa, então quem acabou de entrar continua ali com o horário
  const [fila] = useState(() => CATS.map((c) => (guests.find((g) => !g.chegou && g.cat === c && g.obs) ?? guests.find((g) => !g.chegou && g.cat === c))?.id).filter((id): id is string => !!id))
  const achados = useMemo(() => (q
    ? guests.filter((g) => norm(`${g.nome} ${g.empresa} ${g.mesa}`).includes(q)).slice(0, 6)
    : fila.map((id) => guests.find((g) => g.id === id)).filter((g): g is Guest => !!g)), [guests, q, fila])
  const pessoa = guests.find((g) => g.id === sel) ?? achados[0] ?? null

  function entrar(g: Guest) {
    if (g.chegou) { setAviso(`${g.nome} já entrou às ${hTexto(g.chegou)}.`); return }
    const h = agora()
    marcar(g.id, h); setSel(g.id); setAviso(`${g.nome} entrou às ${hTexto(h)}.`)
  }

  return (
    <div className="porta" aria-labelledby="porta-t">
      <div className="porta-3d"><CredencialViva pessoa={pessoa} /></div>
      <div className="porta-lado">
        <p id="porta-t" className="porta-t">Teste a porta: ache alguém e dê entrada.</p>
        <label className="porta-busca">
          <span className="visually-hidden">Buscar um convidado</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={busca} placeholder="Nome, empresa ou mesa" autoComplete="off" spellCheck={false}
            onChange={(e) => { setBusca(e.target.value); setSel(null) }}
            onKeyDown={(e) => { if (e.key === 'Enter' && pessoa) { e.preventDefault(); entrar(pessoa) } }} />
        </label>
        <ul className="porta-lista">
          {achados.map((g) => (
            <li key={g.id} className={pessoa?.id === g.id ? 'sel' : ''} style={{ '--c': COR[g.cat] } as CSSProperties}>
              <button className="quem" aria-pressed={pessoa?.id === g.id} onClick={() => setSel(g.id)}>
                <strong>{g.nome}</strong><small>{g.cat}, {g.mesa}</small>
              </button>
              {g.chegou
                ? <span className="feito">Entrou às {hTexto(g.chegou)}</span>
                : <button className="bt bt-fantasma" onClick={() => entrar(g)} aria-label={`Dar entrada a ${g.nome}`}>Dar entrada</button>}
            </li>
          ))}
          {!achados.length && <li className="nada">Ninguém com “{busca}”. Na portaria, dá para cadastrar na hora.</li>}
        </ul>
        <p className="porta-aviso" role="status">{aviso}</p>
      </div>
    </div>
  )
}

/** As seis credenciais desenhadas de verdade (a mesma arte do 3D), uma pessoa de cada. */
function Credenciais({ guests }: { guests: Guest[] }) {
  const [artes, setArtes] = useState<string[]>([])
  const pessoas = useMemo(() => CATS.map((c) => guests.find((g) => g.cat === c && g.obs) ?? guests.find((g) => g.cat === c)), [guests])
  const chave = pessoas.map((p) => `${p?.id}${p?.chegou}`).join()
  useEffect(() => {
    let vivo = true
    fontes().then(() => { if (vivo) setArtes(pessoas.map((p) => (p ? frente(p).toDataURL('image/webp', 0.86) : ''))) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return (
    <section className="en-creds container" aria-labelledby="en-creds-t">
      <div className="en-cab">
        <h2 id="en-creds-t">Seis credenciais, uma cor cada.</h2>
        <p>Quem recebe vê na credencial a categoria, a mesa e o recado da noite.</p>
      </div>
      <ul className="creds">
        {CATS.map((c, i) => (
          <li key={c} style={{ '--c': COR[c] } as CSSProperties}>
            <div className="cred-arte">{artes[i] && <img src={artes[i]} width={640} height={960} alt={`Credencial ${c} de ${pessoas[i]?.nome}`} />}</div>
            <strong>{c}</strong>
            <span>{guests.filter((g) => g.cat === c).length} na lista</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
