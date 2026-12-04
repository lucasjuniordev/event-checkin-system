import { useCallback, useEffect, useState } from 'react'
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

export function useGuests() {
  const [guests, setGuests] = useState<Guest[]>(carregar)
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(guests)) }, [guests])
  // outra aba mexeu na lista: acompanha
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === KEY) setGuests(carregar()) }
    addEventListener('storage', on)
    return () => removeEventListener('storage', on)
  }, [])

  const marcar = useCallback((id: string, chegou: string | null) =>
    setGuests((gs) => gs.map((g) => (g.id === id ? { ...g, chegou } : g))), [])
  const adicionar = useCallback((g: Omit<Guest, 'id' | 'chegou'>) => {
    const novo: Guest = { ...g, id: `n${Date.now()}`, chegou: null }
    setGuests((gs) => [...gs, novo])
    return novo
  }, [])
  const substituir = useCallback((lista: Guest[]) => setGuests(lista), [])
  const reiniciar = useCallback(() => setGuests(seed()), [])
  return { guests, marcar, adicionar, substituir, reiniciar }
}
