// Cabeçalho único de todas as páginas (menos a Agenda): ícone na cor da área, título, resumo em uma linha,
// ações à direita e abas com contagem sublinhadas na cor da área. No iPhone, o "+" vira só ícone e as abas rolam.
// Sem 'use client': serve também às páginas do servidor (sem abas de botão).
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
export { BotaoNovo, MenuMais, type ItemMais } from './topo-acoes'

export type AbaTopo<T extends string = string> = { id: T; nome: string; n?: number | string | null; href?: string }

export function Topo<T extends string>({ icone: Icone, titulo, resumo, acoes, abas, aba, mudar }: {
  icone: LucideIcon; titulo: string; resumo?: React.ReactNode; acoes?: React.ReactNode
  abas?: AbaTopo<T>[]; aba?: T; mudar?: (a: T) => void
}) {
  return (
    <header className="topo">
      <div className="topo-linha">
        <span className="topo-ic" aria-hidden><Icone size={22} strokeWidth={2.2} /></span>
        <div className="topo-txt">
          <h1 className="titulo">{titulo}</h1>
          {resumo ? <p>{resumo}</p> : null}
        </div>
        {acoes ? <div className="topo-acoes">{acoes}</div> : null}
      </div>
      {abas && abas.length > 0 && <nav className="topo-abas" aria-label="Abas">
        {abas.map(a => {
          const dentro = <>{a.nome}{a.n != null && a.n !== '' && <small>{a.n}</small>}</>
          return a.href
            ? <Link key={a.id} href={a.href} scroll={false} aria-current={aba === a.id ? 'page' : undefined}>{dentro}</Link>
            : <button key={a.id} aria-current={aba === a.id ? 'page' : undefined} onClick={() => mudar?.(a.id)}>{dentro}</button>
        })}
      </nav>}
    </header>
  )
}
