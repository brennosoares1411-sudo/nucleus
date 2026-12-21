'use client'
// Peças comuns das páginas do Mundo (Pessoas, Lugares e Banca): cabeçalho com um campo que procura e adiciona,
// o nome da pessoa como arte, os letreiros dos lugares e a parte recolhida do fim. Fileiras e painel vêm da Cultura.
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, Plus, Search, X } from 'lucide-react'
import { CAIXA, corDaPessoa, corpo, placaDe, tomDe, type TipoPlaca } from '@/lib/letreiro'
import { MenuMais, type ItemMais } from './topo-acoes'
import './cultura-nova.css'
import './mundo-novo.css'

export const css = (v: Record<string, string | number>) => v as React.CSSProperties
export const cores = ([b, t, c]: readonly string[]) => css({ '--b': b, '--t': t, '--c': c ?? t })

export type Achado = { id: string; arte: React.ReactNode; nome: string; sub: string; abrir: () => void }
export type Adicionar = { nome: string; sub: string; fn: () => void }

export function PaginaMundo<A extends string>({ titulo, dica, busca, setBusca, achados, adicionar, ocupado, menu, abas, aba, mudar, painel, children }: {
  titulo: string; dica: string; busca: string; setBusca: (v: string) => void; achados?: Achado[]; adicionar?: Adicionar | null; ocupado?: boolean
  menu: ItemMais[]; abas: { id: A; nome: string }[]; aba: A | null; mudar: (a: A) => void; painel?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <main className="mn" style={css({ '--cor': 'var(--mundo)' })}>
      <header className="mn-cab">
        <div className="mn-l1">
          <h1 className="titulo">{titulo}</h1>
          <CampoUnico dica={dica} valor={busca} mudar={setBusca} achados={achados} adicionar={adicionar} ocupado={ocupado} />
          <MenuMais itens={menu} texto="Mais" />
        </div>
        <nav className="mn-abas" aria-label="Abas">{abas.map(a => <button key={a.id} aria-current={aba === a.id ? 'page' : undefined} onClick={() => mudar(a.id)}>{a.nome}</button>)}</nav>
      </header>
      <div className="mn-q">{children}</div>
      {painel}
    </main>
  )
}

/** Um campo só: mostra o que já existe e, embaixo, o botão de adicionar. "/" leva até ele. Sem `achados`, quem filtra é a página. */
function CampoUnico({ dica, valor, mudar, achados, adicionar, ocupado }: { dica: string; valor: string; mudar: (v: string) => void; achados?: Achado[]; adicionar?: Adicionar | null; ocupado?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLFormElement>(null), campo = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const barra = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return
      e.preventDefault(); campo.current?.focus()
    }
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false) }
    addEventListener('keydown', barra); addEventListener('pointerdown', fora)
    return () => { removeEventListener('keydown', barra); removeEventListener('pointerdown', fora) }
  }, [])
  const usar = (fn: () => void) => { setAberto(false); fn() }
  const lista = aberto && valor.trim() && achados
  // Enter só adiciona quando nada parecido existe (ou quando o texto já é claramente um cadastro: vírgula ou link).
  const enviar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!achados || !valor.trim()) return
    if (adicionar && !ocupado && (!achados.length || /,|https?:/.test(valor))) usar(adicionar.fn)
    else if (achados[0]) { mudar(''); usar(achados[0].abrir) }
  }
  return (
    <form ref={caixa} className="mn-busca" role="search" onSubmit={enviar} onKeyDown={e => { if (e.key === 'Escape' && (lista || valor)) { e.stopPropagation(); setAberto(false); if (!lista) mudar('') } }}>
      <label><Search size={19} /><input ref={campo} data-mn-campo value={valor} placeholder={dica} aria-label={dica} autoComplete="off" onFocus={() => setAberto(true)} onChange={e => { mudar(e.target.value); setAberto(true) }} />
        {valor && <button type="button" aria-label="Limpar" onClick={() => { mudar(''); campo.current?.focus() }}><X size={18} /></button>}</label>
      {lista && <div className="mn-acha">
        {achados.slice(0, 20).map(a => <button key={a.id} type="button" onClick={() => { mudar(''); usar(a.abrir) }}>{a.arte}<span><b>{a.nome}</b><i>{a.sub}</i></span></button>)}
        {adicionar && <button type="button" className="mn-add" disabled={ocupado} onClick={() => usar(adicionar.fn)}><Plus size={20} /><span><b>{adicionar.nome}</b><i>{adicionar.sub}</i></span></button>}
      </div>}
    </form>
  )
}
export const focarCampo = () => document.querySelector<HTMLInputElement>('[data-mn-campo]')?.focus()

/** O nome é a arte: cor fixa por pessoa e o corpo de letra que cabe. */
export function NomeArte({ id, nome, alto }: { id: string; nome: string; alto?: string | null }) {
  return <span className="mn-nome" style={{ ...cores(corDaPessoa(id)), ...css({ '--f': `${corpo(nome, alto ? 54 : 66)}cqw` }) }}>{alto && <span>{alto}</span>}<b className="titulo">{nome}</b></span>
}

/** O letreiro do lugar, pelo tipo da categoria. `altura`: espaço para o nome, em % da largura. */
export function Placa({ id, nome, icone, bairro, altura }: { id: string; nome: string; icone: string; bairro?: string | null; altura?: number }) {
  const tipo: TipoPlaca = placaDe(icone), [alt, larg] = CAIXA[tipo]
  return <span className={`mn-placa mn-${tipo}`} style={{ ...cores(tomDe(id, tipo, icone)), ...css({ '--f': `${corpo(nome, altura ?? alt, larg)}cqw` }) }}>
    {bairro && <span className="mn-bairro">{bairro}</span>}{tipo === 'turismo' && <ArrowUpRight className="mn-rumo" aria-hidden />}<b className="titulo">{nome}</b></span>
}

/** Fechado no fim da página ou do painel. */
export function Dobrado({ titulo, sub, children }: { titulo: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return <details className="mn-dobra"><summary>{titulo}{sub != null && <small>{sub}</small>}<ChevronDown size={20} /></summary>{children}</details>
}

/** Cabeçalho de uma parte aberta pelo menu ou pelo "Ver todos". */
export const Volta = ({ para, titulo, n, voltar, children }: { para: string; titulo: string; n?: number; voltar: () => void; children?: React.ReactNode }) =>
  <div className="mn-volta"><button className="mn-bt s" onClick={voltar}>← {para}</button><h2>{titulo}{n != null && <small>{n}</small>}</h2>{children}</div>
