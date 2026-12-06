'use client'
// Peças comuns de Filmes e séries, Música e Livros: capa, estrelas, estados e "quem indicou".
import { Star } from 'lucide-react'
import { fotoMundo } from './mundo-comum'
import './cultura.css'

export type PessoaMin = { id: string; nome: string }
const hue = (s: string) => [...s].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 360, 7)
export const imagemTmdb = (p: string | null, tam = 'w342') => p ? `https://image.tmdb.org/t/p/${tam}${p}` : null
export const imagemDe = (foto: string | null, url: string | null) => foto ? fotoMundo(foto) : url

/** Capa: a imagem, ou uma capa desenhada com o título (quando não há imagem). */
export function Capa({ img, titulo, sub, forma = 'p', selo }: { img: string | null; titulo: string; sub?: string; forma?: 'p' | 'q' | 'l'; selo?: React.ReactNode }) {
  return (
    <span className={`cu-capa ${forma}`} style={{ '--h': hue(titulo) } as React.CSSProperties}>
      {img ? <img src={img} alt={titulo} loading="lazy" /> : <span className="cu-arte"><b>{titulo}</b>{sub && <small>{sub}</small>}</span>}
      {selo}
    </span>
  )
}

export function Estrelas({ nota, aoMudar }: { nota: number | null; aoMudar?: (n: number | null) => void }) {
  return (
    <span className="cu-est" role={aoMudar ? 'radiogroup' : 'img'} aria-label={nota ? `Nota ${nota} de 5` : 'Sem nota'}>
      {[1, 2, 3, 4, 5].map(n => aoMudar
        ? <button key={n} type="button" className={n <= (nota ?? 0) ? 'on' : ''} aria-label={`${n} estrelas`} onClick={() => aoMudar(nota === n ? null : n)}><Star size={20} fill={n <= (nota ?? 0) ? 'currentColor' : 'none'} /></button>
        : <i key={n} className={n <= (nota ?? 0) ? 'on' : ''}><Star size={13} fill={n <= (nota ?? 0) ? 'currentColor' : 'none'} /></i>)}
    </span>
  )
}

export function Estados<T extends string>({ opcoes, valor, aoMudar }: { opcoes: [T, string, string][]; valor: T; aoMudar: (v: T) => void }) {
  return <div className="cu-estados">{opcoes.map(([id, nome, cor]) => <button key={id} type="button" aria-pressed={valor === id} style={{ '--e': cor } as React.CSSProperties} onClick={() => aoMudar(id)}>{nome}</button>)}</div>
}

/** "Quem indicou" (opcional) e "indicado para" (várias pessoas). Liga à tabela de Pessoas; sem tela própria. */
export function Indicacao({ pessoas, indicou, para, aoMudar }: { pessoas: PessoaMin[]; indicou: string | null; para?: string[]; aoMudar: (v: { indicou: string | null; para: string[] }) => void }) {
  if (!pessoas.length) return <p className="mu-suave">Cadastre pessoas para marcar quem indicou.</p>
  return (
    <>
      <label className="mu-campo"><span>Quem indicou (opcional)</span>
        <select value={indicou ?? ''} onChange={e => aoMudar({ indicou: e.target.value || null, para: para ?? [] })}><option value="">Ninguém</option>{pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      {para && <>
        <div className="mu-campo"><span>Indiquei para</span></div>
        <div className="mu-chips">{pessoas.map(p => <button key={p.id} type="button" className="mu-chip" aria-pressed={para.includes(p.id)} onClick={() => aoMudar({ indicou, para: para.includes(p.id) ? para.filter(x => x !== p.id) : [...para, p.id] })}>{p.nome.split(' ')[0]}</button>)}</div>
      </>}
    </>
  )
}

export const nomeDe = (pessoas: PessoaMin[], id: string | null) => pessoas.find(p => p.id === id)?.nome.split(' ')[0] ?? null
