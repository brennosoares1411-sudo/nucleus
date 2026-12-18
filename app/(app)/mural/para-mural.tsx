'use client'
// "Mural" nas citações de Livros e "frase para o mural" em Filmes: a frase cai em "Sem parede".
import { LayoutGrid } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { novoItemMural } from './acoes'

export function ParaMural({ texto, autor, origem, origemId, rotulo = 'Mural' }: { texto?: string | null; autor?: string | null; origem: 'livros' | 'filmes'; origemId: string; rotulo?: string }) {
  const { rodar, ocupado } = useRodar()
  const mandar = () => {
    const t = texto?.trim() || window.prompt('Frase para o mural:')?.trim()
    if (!t) return
    rodar(() => novoItemMural({ tipo: 'frase', texto: t, autor, origem, origem_id: origemId }), 'No mural, em "Sem parede".')
  }
  return <button type="button" className="botao secundario" disabled={ocupado} onClick={mandar}><LayoutGrid size={14} /> {rotulo}</button>
}
