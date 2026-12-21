'use client'
// Ações do cabeçalho (topo.tsx): o "+" principal e o menu "⋯".
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal, Plus, type LucideIcon } from 'lucide-react'

/** Botão principal do cabeçalho ("+ Livro"); no iPhone fica só o "+". */
export function BotaoNovo({ nome, onClick, href }: { nome: string; onClick?: () => void; href?: string }) {
  const dentro = <><Plus size={17} strokeWidth={2.8} /><span>{nome}</span></>
  return href
    ? <Link href={href} className="btn-hoje topo-novo" aria-label={`Novo: ${nome}`}>{dentro}</Link>
    : <button className="btn-hoje topo-novo" onClick={onClick} aria-label={`Novo: ${nome}`}>{dentro}</button>
}

export type ItemMais = { nome: string; n?: number | null; icone?: LucideIcon; onClick?: () => void; href?: string }

/** O "⋯" do cabeçalho: guarda o que se usa pouco (importar, revisar, configurar). */
export function MenuMais({ itens, rotulo = 'Mais opções', texto }: { itens: ItemMais[]; rotulo?: string; texto?: string }) {
  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    addEventListener('pointerdown', fora); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', esc) }
  }, [aberto])
  return (
    <div className="topo-mais" ref={caixa}>
      <button className="btn-ic" aria-label={rotulo} aria-expanded={aberto} onClick={() => setAberto(!aberto)}><MoreHorizontal size={19} />{texto}</button>
      {aberto && <div className="topo-menu" role="menu">
        {itens.map(i => {
          const dentro = <>{i.icone && <i.icone size={17} />}<span>{i.nome}</span>{i.n ? <small>{i.n}</small> : null}</>
          return i.href
            ? <Link key={i.nome} role="menuitem" href={i.href} onClick={() => setAberto(false)}>{dentro}</Link>
            : <button key={i.nome} role="menuitem" onClick={() => { setAberto(false); i.onClick?.() }}>{dentro}</button>
        })}
      </div>}
    </div>
  )
}
