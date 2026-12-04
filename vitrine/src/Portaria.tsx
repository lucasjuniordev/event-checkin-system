import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { CATS, COR, EVENTO, hTexto, iniciais, norm, toMin, hhmm, type Cat, type Guest } from './data'
import { agora, useGuests } from './store'
import { CredencialViva } from './Credenciais3D'
import { Logo } from './Logo'
import './portaria.css'

type Filtro = 'todos' | 'aguardando' | 'chegaram'
const AVISO = 'aviso:'

/** destaca o trecho buscado no nome, sem depender de acento */
function Marca({ texto, q }: { texto: string; q: string }) {
  if (!q) return <>{texto}</>
  const i = norm(texto).indexOf(q)
  if (i < 0) return <>{texto}</>
  return <>{texto.slice(0, i)}<mark>{texto.slice(i, i + q.length)}</mark>{texto.slice(i + q.length)}</>
}

export function Portaria({ vitrine = false }: { vitrine?: boolean }) {
  const { guests, marcar, adicionar, substituir, reiniciar } = useGuests()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [cats, setCats] = useState<Cat[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [toast, setToast] = useState<{ texto: string; desfazer?: () => void } | null>(null)
  const [novo, setNovo] = useState(false)
  const [importe, setImporte] = useState<Guest[] | null>(null)
  const [hora, setHora] = useState(agora)
  const buscaRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)

  useEffect(() => { const t = setInterval(() => setHora(agora()), 5000); return () => clearInterval(t) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 5200); return () => clearTimeout(t) }, [toast])
  // "/" leva para a busca, de qualquer lugar
  useEffect(() => {
    if (vitrine) return
    const on = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); buscaRef.current?.focus() }
    }
    addEventListener('keydown', on); return () => removeEventListener('keydown', on)
  }, [vitrine])

  const q = norm(busca.trim())
  const ordenados = useMemo(() => [...guests].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [guests])
  const visiveis = useMemo(() => ordenados.filter((g) =>
    (filtro === 'todos' || (filtro === 'chegaram') === !!g.chegou) &&
    (!cats.length || cats.includes(g.cat)) &&
    (!q || norm(`${g.nome} ${g.empresa} ${g.mesa}`).includes(q))), [ordenados, filtro, cats, q])
  const grupos = useMemo(() => {
    const m = new Map<string, Guest[]>()
    for (const g of visiveis) { const l = norm(g.nome[0]).toUpperCase(); m.set(l, [...(m.get(l) ?? []), g]) }
    return m
  }, [visiveis])

  const dentro = guests.filter((g) => g.chegou).length
  const total = guests.length
  const selecionado = guests.find((g) => g.id === sel) ?? visiveis[0] ?? null

  function alternar(g: Guest) {
    if (g.chegou) {
      const antes = g.chegou
      marcar(g.id, null)
      setToast({ texto: `Entrada de ${g.nome} desfeita.`, desfazer: () => marcar(g.id, antes) })
    } else {
      const h = agora()
      marcar(g.id, h)
      setToast({ texto: `${g.nome} entrou às ${hTexto(h)}.`, desfazer: () => marcar(g.id, null) })
    }
    setSel(g.id)
  }

  function teclas(e: React.KeyboardEvent) {
    const i = Math.max(0, visiveis.findIndex((g) => g.id === selecionado?.id))
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const prox = visiveis[Math.min(visiveis.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]
      if (prox) { setSel(prox.id); document.getElementById(`c-${prox.id}`)?.scrollIntoView({ block: 'nearest' }) }
    } else if (e.key === 'Enter' && selecionado) {
      e.preventDefault()
      // na porta, Enter só dá entrada: desfazer fica no botão, para ninguém sair da lista sem querer
      if (selecionado.chegou) setToast({ texto: `${selecionado.nome} já entrou às ${hTexto(selecionado.chegou)}.` })
      else alternar(selecionado)
    } else if (e.key === 'Escape') setBusca('')
  }

  // chegadas a cada 15 minutos, das 18:45 até agora
  const faixas = useMemo(() => {
    const ini = toMin('18:45'), fim = Math.max(toMin(hora), ini + 15)
    const n = Math.ceil((fim - ini) / 15), conta = Array(n).fill(0)
    for (const g of guests) if (g.chegou && g.cat !== 'Equipe') { const k = Math.floor((toMin(g.chegou) - ini) / 15); if (k >= 0 && k < n) conta[k]++ }
    return conta.map((v, k) => ({ v, h: hhmm(ini + k * 15) }))
  }, [guests, hora])
  const pico = Math.max(1, ...faixas.map((f) => f.v))
  const iPico = faixas.findIndex((f) => f.v === pico)
  const ultimas = useMemo(() => guests.filter((g) => g.chegou).sort((a, b) => toMin(b.chegou!) - toMin(a.chegou!) || b.id.localeCompare(a.id)).slice(0, 5), [guests])

  async function lerPlanilha(f: File) {
    try {
      const { readSheet } = await import('read-excel-file/browser')
      const linhas = await readSheet(f)
      const cab = (linhas[0] ?? []).map((c) => norm(String(c ?? '')))
      const col = (...nomes: string[]) => cab.findIndex((c) => nomes.includes(c))
      const iNome = col('nome', 'nome completo', 'convidado', 'name')
      if (iNome < 0) throw new Error(AVISO + 'A planilha precisa de uma coluna Nome.')
      const iEmp = col('empresa', 'organizacao', 'organização', 'veiculo'), iCat = col('categoria', 'tipo', 'credencial')
      const iMesa = col('mesa', 'setor', 'lugar'), iObs = col('observacao', 'obs', 'observacoes')
      const txt = (l: unknown[], i: number) => (i >= 0 && l[i] != null ? String(l[i]).trim().slice(0, 120) : '')
      const lista: Guest[] = linhas.slice(1).map((l, k) => {
        const c = CATS.find((x) => norm(x) === norm(txt(l, iCat))) ?? 'Convidado'
        return { id: `p${k}`, nome: txt(l, iNome), empresa: txt(l, iEmp), cat: c, mesa: txt(l, iMesa), obs: txt(l, iObs), chegou: null }
      }).filter((g) => g.nome)
      if (!lista.length) throw new Error(AVISO + 'Nenhum nome encontrado na planilha.')
      setImporte(lista.slice(0, 5000))
    } catch (e) {
      const m = e instanceof Error ? e.message : ''
      setToast({ texto: m.startsWith(AVISO) ? m.slice(AVISO.length) : 'Não foi possível ler este arquivo. Envie um arquivo .xlsx com a coluna Nome.' })
    }
  }

  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

  return (
    <div className={`pt${vitrine ? ' pt-vitrine' : ''}`}>
      <header className="pt-top">
        <a href="#/" className="pt-logo" aria-label="Na Lista, voltar para a apresentação"><Logo /></a>
        <div className="pt-evento">
          <strong>{EVENTO.nome}</strong>
          <span>{EVENTO.local}, {EVENTO.data.toLocaleLowerCase('pt-BR')}</span>
        </div>
        <span className="pt-aovivo">Portaria aberta <b>{hora}</b></span>
        <div className="pt-acoes">
          <button className="bt bt-fantasma" onClick={() => arquivoRef.current?.click()}>Importar planilha</button>
          <input ref={arquivoRef} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) lerPlanilha(f); e.target.value = '' }} />
          <button className="bt bt-fantasma" onClick={() => print()}>PDF dos presentes</button>
          <button className="bt bt-ouro" onClick={() => setNovo(true)}>+ Convidado</button>
        </div>
      </header>

      <div className="pt-corpo">
        <section className="pt-lista" aria-label="Lista de convidados">
          <div className="pt-busca">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input ref={buscaRef} value={busca} onChange={(e) => { setBusca(e.target.value); setSel(null) }} onKeyDown={teclas}
              placeholder="Buscar nome, empresa ou mesa" aria-label="Buscar convidados" autoComplete="off" spellCheck={false} />
            <span className="pt-dica">{busca ? <><kbd>↑</kbd><kbd>↓</kbd> escolhe, <kbd>Enter</kbd> dá entrada</> : <kbd>/</kbd>}</span>
          </div>
          <div className="pt-filtros">
            {([['todos', 'Todos', total], ['aguardando', 'Aguardando', total - dentro], ['chegaram', 'Chegaram', dentro]] as const).map(([v, r, n]) => (
              <button key={v} className={`chip${filtro === v ? ' on' : ''}`} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{r} <b>{n}</b></button>
            ))}
            <span className="pt-sep" />
            {CATS.map((c) => (
              <button key={c} className={`chip chip-cat${cats.includes(c) ? ' on' : ''}`} aria-pressed={cats.includes(c)} style={{ '--c': COR[c] } as CSSProperties}
                onClick={() => setCats((cs) => cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c])}><i />{c}</button>
            ))}
            <span className="pt-mostrando">{visiveis.length === total ? `${total} nomes` : `${visiveis.length} de ${total}`}</span>
          </div>

          <div className="pt-rolo" ref={listaRef}>
            {!visiveis.length && (
              <div className="pt-vazio">
                <p className="serif">Ninguém com “{busca}” na lista.</p>
                <p>Confira a grafia ou cadastre na hora.</p>
                <button className="bt bt-ouro" onClick={() => setNovo(true)}>Cadastrar “{busca}”</button>
              </div>
            )}
            {[...grupos].map(([letra, gs]) => (
              <div key={letra} className="pt-grupo" id={`l-${letra}`}>
                <div className="pt-letra"><h3>{letra}</h3><span>{gs.length}</span></div>
                <ul>
                  {gs.map((g) => (
                    <li key={g.id} id={`c-${g.id}`} className={`pt-linha${g.chegou ? ' dentro' : ''}${selecionado?.id === g.id ? ' sel' : ''}`}
                      style={{ '--c': COR[g.cat] } as CSSProperties} onClick={() => setSel(g.id)}>
                      <span className="av">{iniciais(g.nome)}</span>
                      <span className="quem">
                        <strong><Marca texto={g.nome} q={q} /></strong>
                        <small>{[g.empresa, g.mesa].filter(Boolean).join(', ')}{g.obs && <em>{g.obs}</em>}</small>
                      </span>
                      <span className="tag">{g.cat}</span>
                      {g.chegou
                        ? <button className="st st-dentro" onClick={(e) => { e.stopPropagation(); alternar(g) }} aria-label={`Desfazer entrada de ${g.nome}`}><svg viewBox="0 0 24 24"><path d="m5 12.5 4.3 4.3L19.5 6.8" /></svg>{g.chegou}</button>
                        : <button className="st st-fora" onClick={(e) => { e.stopPropagation(); alternar(g) }} aria-label={`Dar entrada a ${g.nome}`}>Dar entrada</button>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <nav className="pt-az" aria-label="Ir para a letra">
            {letras.map((l) => <button key={l} disabled={!grupos.has(l)} onClick={() => document.getElementById(`l-${l}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>{l}</button>)}
          </nav>
        </section>

        <aside className="pt-painel">
          <div className="pt-cred">
            <CredencialViva pessoa={selecionado} />
            {selecionado && (
              <div className="pt-cred-acao">
                <div>
                  <span className="rot">{selecionado.chegou ? `Entrou às ${hTexto(selecionado.chegou)}` : 'Aguardando'}</span>
                  <strong>{selecionado.nome}</strong>
                  {selecionado.obs && <span className="obs">{selecionado.obs}</span>}
                </div>
                <button className={`bt ${selecionado.chegou ? 'bt-fantasma' : 'bt-ouro'}`} onClick={() => alternar(selecionado)}>
                  {selecionado.chegou ? 'Desfazer' : 'Dar entrada'}
                </button>
              </div>
            )}
          </div>

          <div className="pt-placar">
            <div className="pt-num"><strong>{dentro}</strong><span>de {total}<br />já entraram</span></div>
            <div className="pt-barra" role="progressbar" aria-label="Convidados que já entraram" aria-valuemin={0} aria-valuemax={total} aria-valuenow={dentro}>
              <span style={{ transform: `scaleX(${dentro / Math.max(total, 1)})` }} />
            </div>
            <div className="pt-mini"><span>{Math.round((dentro / Math.max(total, 1)) * 100)}% da lista</span><span>{total - dentro} aguardando</span></div>
          </div>

          <div className="pt-bloco">
            <h4>Chegadas a cada 15 min <span>pico às {hTexto(faixas[iPico]?.h ?? '')}</span></h4>
            <div className="pt-graf" role="img" aria-label={`Chegadas a cada 15 minutos: pico às ${hTexto(faixas[iPico]?.h ?? '')}, com ${pico} entradas`}>
              {faixas.map((f, k) => <span key={k} className={k === iPico ? 'pico' : ''} style={{ height: `${Math.max(3, (f.v / pico) * 100)}%` }} title={`${f.h}: ${f.v}`} />)}
            </div>
            <div className="pt-eixo"><span>{faixas[0]?.h}</span><span>{faixas[Math.floor(faixas.length / 2)]?.h}</span><span>agora</span></div>
          </div>

          <div className="pt-bloco">
            <h4>Por credencial</h4>
            <ul className="pt-cats">
              {CATS.map((c) => {
                const t = guests.filter((g) => g.cat === c), d = t.filter((g) => g.chegou).length
                return (
                  <li key={c} style={{ '--c': COR[c] } as CSSProperties}>
                    <span className="n">{c}</span>
                    <span className="b"><i style={{ transform: `scaleX(${d / Math.max(t.length, 1)})` }} /></span>
                    <span className="v">{d}<small>/{t.length}</small></span>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="pt-bloco">
            <h4>Últimas entradas</h4>
            <ol className="pt-ultimas">
              {ultimas.map((g) => (
                <li key={g.id} style={{ '--c': COR[g.cat] } as CSSProperties}>
                  <time>{g.chegou}</time><span>{g.nome}</span><i>{g.cat}</i>
                </li>
              ))}
            </ol>
          </div>
          <div className="pt-rodape">
            <span>Dados fictícios, salvos só neste navegador.</span>
            <button className="lk" onClick={() => { if (confirm('Voltar a lista ao início da demonstração? As mudanças feitas aqui serão perdidas.')) { reiniciar(); setSel(null) } }}>Reiniciar a demonstração</button>
          </div>
        </aside>
      </div>

      {toast && (
        <div className="pt-toast" role="status">
          <span>{toast.texto}</span>
          {toast.desfazer && <button onClick={() => { toast.desfazer!(); setToast(null) }}>Desfazer</button>}
        </div>
      )}

      {novo && <NovoConvidado nome={busca} fechar={() => setNovo(false)} salvar={(g) => { const n = adicionar(g); setBusca(''); setSel(n.id); setNovo(false); setToast({ texto: `Nome incluído na lista: ${n.nome}.` }) }} />}

      {importe && (
        <div className="pt-modal" role="dialog" aria-modal="true" aria-labelledby="imp-t" onClick={(e) => e.target === e.currentTarget && setImporte(null)}>
          <div className="pt-caixa">
            <p className="rot">Importar planilha</p>
            <h2 id="imp-t" className="serif">{importe.length} nomes encontrados</h2>
            <p>A lista atual ({total} nomes, {dentro} com entrada) será substituída por esta. Na lista nova, ninguém começa com entrada registrada.</p>
            <ul className="pt-previa">{importe.slice(0, 4).map((g) => <li key={g.id}><b>{g.nome}</b> {[g.empresa, g.cat].filter(Boolean).join(', ')}</li>)}{importe.length > 4 && <li>e mais {importe.length - 4}…</li>}</ul>
            <div className="pt-botoes">
              <button className="bt bt-fantasma" onClick={() => setImporte(null)}>Cancelar</button>
              <button className="bt bt-ouro" onClick={() => { substituir(importe); setImporte(null); setSel(null); setBusca(''); setCats([]); setFiltro('todos'); setToast({ texto: `Lista substituída: ${importe.length} nomes.` }) }}>Substituir a lista</button>
            </div>
          </div>
        </div>
      )}

      {/* só aparece no PDF */}
      <section className="pt-impressao" aria-hidden="true">
        <h1>{EVENTO.nome}: presentes</h1>
        <p>{EVENTO.local}, {EVENTO.data.toLocaleLowerCase('pt-BR')}. {dentro} de {total} convidados, lista gerada às {hTexto(hora)}.</p>
        <table>
          <thead><tr><th>Nome</th><th>Empresa</th><th>Credencial</th><th>Mesa</th><th>Entrada</th></tr></thead>
          <tbody>{ordenados.filter((g) => g.chegou).map((g) => <tr key={g.id}><td>{g.nome}</td><td>{g.empresa}</td><td>{g.cat}</td><td>{g.mesa}</td><td>{g.chegou}</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  )
}

function NovoConvidado({ nome, fechar, salvar }: { nome: string; fechar: () => void; salvar: (g: Omit<Guest, 'id' | 'chegou'>) => void }) {
  const [f, setF] = useState({ nome, empresa: '', cat: 'Convidado' as Cat, mesa: '', obs: '' })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <div className="pt-modal" role="dialog" aria-modal="true" aria-labelledby="novo-t" onClick={(e) => e.target === e.currentTarget && fechar()} onKeyDown={(e) => e.key === 'Escape' && fechar()}>
      <form className="pt-caixa" onSubmit={(e) => { e.preventDefault(); if (f.nome.trim()) salvar({ ...f, nome: f.nome.trim().slice(0, 120) }) }}>
        <p className="rot">Na hora, na porta</p>
        <h2 id="novo-t" className="serif">Novo convidado</h2>
        <label>Nome<input autoFocus required maxLength={120} value={f.nome} onChange={set('nome')} /></label>
        <div className="pt-duas">
          <label>Empresa<input maxLength={120} value={f.empresa} onChange={set('empresa')} placeholder="Opcional" /></label>
          <label>Mesa<input maxLength={40} value={f.mesa} onChange={set('mesa')} placeholder="Ex.: Mesa 12" /></label>
        </div>
        <label>Credencial<select value={f.cat} onChange={set('cat')}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Observação<input maxLength={120} value={f.obs} onChange={set('obs')} placeholder="Opcional" /></label>
        <div className="pt-botoes">
          <button type="button" className="bt bt-fantasma" onClick={fechar}>Cancelar</button>
          <button className="bt bt-ouro">Incluir na lista</button>
        </div>
      </form>
    </div>
  )
}
