import { useCallback, useSyncExternalStore } from 'react'
import { AGORA_DEMO, hhmm, seed, type Guest } from './data'

const KEY = 'na-lista-demo-v1'
const inicio = Date.now()

/** relógio da demonstração: começa às 21:40 e anda com o tempo real */
export const agora = () => hhmm(AGORA_DEMO + (Date.now() - inicio) / 60000)

function carregar(): Guest[] {
  try {
    const salvo = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (Array.isArray(salvo) && salvo.length) return salvo
  } catch { /* lista corrompida: volta para a semente */ }
  return seed()
}

// uma lista só por aba: a porta de teste da apresentação e a portaria mexem na mesma
let lista = carregar()
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())
function mudar(f: (gs: Guest[]) => Guest[]) {
  lista = f(lista)
  localStorage.setItem(KEY, JSON.stringify(lista))
  avisar()
}
// outra aba mexeu na lista: acompanha
addEventListener('storage', (e) => { if (e.key === KEY) { lista = carregar(); avisar() } })
const assinar = (o: () => void) => { ouvintes.add(o); return () => { ouvintes.delete(o) } }

export function useGuests() {
  const guests = useSyncExternalStore(assinar, () => lista)
  const marcar = useCallback((id: string, chegou: string | null) =>
    mudar((gs) => gs.map((g) => (g.id === id ? { ...g, chegou } : g))), [])
  const adicionar = useCallback((g: Omit<Guest, 'id' | 'chegou'>) => {
    const novo: Guest = { ...g, id: `n${Date.now()}`, chegou: null }
    mudar((gs) => [...gs, novo])
    return novo
  }, [])
  const substituir = useCallback((l: Guest[]) => mudar(() => l), [])
  const reiniciar = useCallback(() => mudar(() => seed()), [])
  return { guests, marcar, adicionar, substituir, reiniciar }
}
