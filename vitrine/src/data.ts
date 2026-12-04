// Tudo aqui é inventado: evento, empresas e pessoas da Rede Aurora (marca fictícia das vitrines).
export type Cat = 'VIP' | 'Elenco' | 'Imprensa' | 'Patrocínio' | 'Convidado' | 'Equipe'
export type Guest = { id: string; nome: string; empresa: string; cat: Cat; mesa: string; obs: string; chegou: string | null }

export const EVENTO = {
  nome: 'Prêmio Aurora 2026',
  local: 'Pavilhão Aurora',
  data: 'Sábado, 12 de dezembro',
  abre: '19:00',
}

export const CATS: Cat[] = ['VIP', 'Elenco', 'Imprensa', 'Patrocínio', 'Convidado', 'Equipe']
export const COR: Record<Cat, string> = {
  VIP: '#f0c674', Elenco: '#ff7a8a', Imprensa: '#7cc4ff', 'Patrocínio': '#9d85ff', Convidado: '#c9c3d6', Equipe: '#5fd3a8',
}

const NOMES = ['Ana', 'Bruno', 'Camila', 'Diego', 'Elisa', 'Felipe', 'Giovana', 'Heitor', 'Isadora', 'João', 'Karina', 'Lucas', 'Marina', 'Nícolas', 'Olívia', 'Pedro', 'Rafaela', 'Samuel', 'Tainá', 'Vinícius', 'Yasmin', 'Zeca', 'Bianca', 'Caio', 'Débora', 'Enzo', 'Flávia', 'Gustavo', 'Helena', 'Igor', 'Júlia', 'Leonardo', 'Luana', 'Mateus', 'Natália', 'Otávio', 'Paula', 'Renato', 'Sofia', 'Thiago', 'Valentina', 'Wagner', 'Alice', 'Bernardo', 'Clara', 'Davi', 'Estela', 'Fábio', 'Gabriela', 'Hugo', 'Irene', 'Joaquim', 'Larissa', 'Murilo', 'Nara', 'Raul', 'Sabrina', 'Tomás', 'Úrsula', 'Vitor']
const SOBRENOMES = ['Almeida', 'Barros', 'Cardoso', 'Duarte', 'Esteves', 'Farias', 'Gouveia', 'Holanda', 'Lacerda', 'Macedo', 'Nogueira', 'Pacheco', 'Queiroz', 'Rezende', 'Siqueira', 'Teixeira', 'Valadares', 'Xavier', 'Amaral', 'Bittencourt', 'Castilho', 'Dantas', 'Figueira', 'Guimarães', 'Leite', 'Moraes', 'Novaes', 'Prado', 'Ribas', 'Sampaio', 'Torres', 'Vasconcelos', 'Aragão', 'Brandão', 'Coelho', 'Freire', 'Lins', 'Medeiros', 'Peixoto', 'Rangel']
const EMPRESAS: Record<Cat, string[]> = {
  VIP: ['Rede Aurora, Diretoria', 'Banco Altiplano', 'Vértice Seguros', 'Construtora Monólito'],
  Elenco: ['Novela Maré Alta', 'Jornal da Noite', 'Programa Sala de Estar', 'Aurora Esporte'],
  Imprensa: ['Revista Plateia', 'Portal Eixo', 'Rádio Cerrado FM', 'Agência Faro'],
  'Patrocínio': ['Cerrado Motors', 'Café Planalto', 'Lumen Telecom', 'Farmácias Bem+'],
  Convidado: ['Lumen Comunicação', 'Estúdio Norte', 'Instituto Ipê', 'Clube Lago Sul', 'Escola Vereda'],
  Equipe: ['Rede Aurora, Produção', 'Rede Aurora, Técnica', 'Rede Aurora, Comercial'],
}
const OBS = ['Acompanhante +1', 'Acesso pela rampa', 'Retirar convite no balcão', 'Entrevista no tapete às 20h', 'Dieta vegana', 'Chega após o jornal']
// quantos de cada categoria, somando 480
const QTD: [Cat, number][] = [['VIP', 36], ['Elenco', 44], ['Imprensa', 52], ['Patrocínio', 60], ['Convidado', 248], ['Equipe', 40]]

function rnd(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 }
}

export const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.floor(min % 60)).padStart(2, '0')}`
/** hora dentro de frase, no padrão brasileiro: 19:50 vira 19h50 e 20:00 vira 20h */
export const hTexto = (h: string) => h.replace(/:00$/, 'h').replace(':', 'h')
export const toMin = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b }

/** a noite na hora da demonstração: 21:40, com 2 de cada 3 já lá dentro */
export const AGORA_DEMO = toMin('21:40')

export function seed(): Guest[] {
  const r = rnd(20261212)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const usados = new Set<string>()
  const out: Guest[] = []
  for (const [cat, n] of QTD) {
    for (let i = 0; i < n; i++) {
      let nome = ''
      do nome = `${pick(NOMES)} ${pick(SOBRENOMES)}${r() < 0.35 ? ' ' + pick(SOBRENOMES) : ''}`; while (usados.has(nome))
      usados.add(nome)
      const veio = r() < (cat === 'Equipe' ? 0.95 : cat === 'VIP' ? 0.55 : 0.66)
      // chegadas entre 18:50 e 21:38, com o pico perto das 19:40
      const pico = (r() + r() + r()) / 3
      const min = cat === 'Equipe' ? toMin('17:30') + r() * 70 : toMin('18:50') + pico * 168
      out.push({
        id: `g${out.length}`,
        nome,
        empresa: pick(EMPRESAS[cat]),
        cat,
        mesa: cat === 'Equipe' ? 'Bastidor' : cat === 'Imprensa' ? 'Tapete' : `Mesa ${cat === 'VIP' ? 1 + Math.floor(r() * 6) : 7 + Math.floor(r() * 54)}`,
        obs: r() < 0.12 ? pick(OBS) : '',
        chegou: veio ? hhmm(min) : null,
      })
    }
  }
  return out
}

/** iniciais para o selo: primeiro e último nome */
export const iniciais = (nome: string) => { const p = nome.trim().split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() }

/** comparação sem acento e sem caixa, para a busca */
export const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR')
