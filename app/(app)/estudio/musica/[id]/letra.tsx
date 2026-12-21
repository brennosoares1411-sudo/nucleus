'use client'
// Estúdio · a letra na tela: a parte ativa em corpo grande com as rimas embaixo; as outras, um toque para escrever.
// Com "Cifra", tocar numa sílaba põe o acorde; com "Sílabas", a contagem de cada verso aparece no fim dele.
import { useLayoutEffect, useRef, useState } from 'react'
import { campo, transpor } from '@/lib/teoria'
import { pedacos } from '@/lib/cifra-linha'
import { porAcorde, semAcordes } from '@/lib/letra-acordes'
import { metrica } from '@/lib/silabas'
import type { Bloco, MinhaRima } from '../../dados'
import { FaixaRimas, palavraNoCursor } from './rimas'

export type Parte = { k: string; nome: string; letra: string }
const mesmo = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
/** Parte vazia com o nome de uma anterior que tem letra repete aquela. */
export const repeteDe = (ps: Parte[], i: number) => ps[i].letra.trim() ? -1 : ps.findIndex((o, j) => j < i && o.letra.trim() && mesmo(o.nome, ps[i].nome))

export function PartesDaLetra({ musica, partes, blocos, ativa, setAtiva, mudar, silabas, minhas, focar, abrirParte }: {
  musica: string; partes: Parte[]; blocos: Bloco[] | null; ativa: number; setAtiva: (i: number) => void; mudar: (i: number, puro: string) => void
  silabas: boolean; minhas: MinhaRima[]; focar: React.RefObject<boolean>; abrirParte: (i: number) => void }) {
  return <>{partes.map((s, i) => {
    const rep = repeteDe(partes, i), puro = semAcordes(s.letra)
    return (
      <section key={s.k}>
        <h3><button onClick={() => abrirParte(i)} aria-label={`Ajustar ${s.nome}`}>{s.nome}</button></h3>
        {i === ativa ? <Ativa musica={musica} nome={s.nome} puro={puro} mudar={t => mudar(i, t)} minhas={minhas} focar={focar} dica={rep >= 0 ? `Igual a ${partes[rep].nome}. Escreva para mudar só aqui` : 'Escreva aqui'} silabas={silabas} />
          : <button className="ver" onClick={() => { focar.current = true; setAtiva(i) }}>{rep >= 0 ? semAcordes(partes[rep].letra) : puro.trim() ? silabas ? puro.split('\n').map((l, y) => <span key={y} className="ln">{l || ' '}{l.trim() && <small>{metrica(l, blocos?.[i]?.elisoes[l] ?? []).poeticas}</small>}</span>) : puro : 'Vazio'}</button>}
      </section>)
  })}</>
}

function Ativa({ musica, nome, puro, mudar, minhas, focar, dica, silabas }: { musica: string; nome: string; puro: string; mudar: (t: string) => void; minhas: MinhaRima[]; focar: React.RefObject<boolean>; dica: string; silabas: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [palavra, setPalavra] = useState(() => palavraNoCursor(puro, puro.length))
  const cursor = useRef<number | null>(null)
  useLayoutEffect(() => {
    const e = ref.current!
    const caber = () => { e.style.height = '0'; e.style.height = `${e.scrollHeight}px` }
    caber()
    if (cursor.current != null) { e.setSelectionRange(cursor.current, cursor.current); cursor.current = null }
    const o = new ResizeObserver(caber); o.observe(e.parentElement!)
    return () => o.disconnect()
  }, [puro])
  useLayoutEffect(() => {
    if (!focar.current) return
    focar.current = false
    ref.current!.focus({ preventScroll: true }); ref.current!.setSelectionRange(puro.length, puro.length)
    ref.current!.closest('section')?.scrollIntoView({ block: 'nearest' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ver = () => { const e = ref.current; if (e) setPalavra(palavraNoCursor(e.value, e.selectionStart)) }
  const usar = (p: string) => {
    const e = ref.current!, a = e.value.slice(0, e.selectionStart), d = e.value.slice(e.selectionEnd)
    const novo = a + (a && !/\s$/.test(a) ? ' ' : '') + p
    cursor.current = novo.length
    mudar(novo + (d && !/^[\s.,;!?]/.test(d) ? ' ' : '') + d); e.focus()
  }
  return <>
    <textarea ref={ref} className="ativa" rows={1} value={puro} aria-label={nome} placeholder={dica} autoCapitalize="sentences" maxLength={20000}
      onChange={e => { mudar(e.target.value); setPalavra(palavraNoCursor(e.target.value, e.target.selectionStart)) }} onSelect={ver} />
    {silabas && <p className="nm-sv nm-pq nm-num">Sílabas: {puro.split('\n').filter(l => l.trim()).map(l => metrica(l).poeticas).join(', ') || 'escreva um verso'}</p>}
    <FaixaRimas musica={musica} palavra={palavra} minhas={minhas} usar={usar} />
  </>
}

type Alvo = { i: number; linha: number; pos: number; silaba: string; acorde: string }
/** A letra com os acordes em cima. */
export function Cifra({ partes, tom, tr, setTr, gravarTom, mudar }: { partes: Parte[]; tom: string | null; tr: number; setTr: (n: number) => void; gravarTom: () => void; mudar: (i: number, letra: string) => void }) {
  const [alvo, setAlvo] = useState<Alvo | null>(null)
  const [outro, setOutro] = useState('')
  const mostra = (a: string) => tr ? transpor(a, tr) : a
  const doTom = campo(tom).map(g => g.acorde)
  const usados = [...new Set(partes.flatMap(p => [...p.letra.matchAll(/\[([^\]\n]+)\]/g)].map(m => m[1])))]
  const opcoes = [...new Set([...doTom, ...usados])].slice(0, 18)
  const por = (a: string) => {
    if (!alvo) return
    const ls = partes[alvo.i].letra.split('\n')
    ls[alvo.linha] = porAcorde(ls[alvo.linha] ?? '', alvo.pos, a)
    mudar(alvo.i, ls.join('\n')); setAlvo(null); setOutro('')
  }
  return <>
    <div className="el-paleta">
      <div className="nm-chs">
        <span className="nm-pq" style={{ fontWeight: 650 }}>{alvo ? `Acorde em “${alvo.silaba.trim() || 'fim do verso'}”` : 'Toque na sílaba que recebe o acorde'}</span>
        <span className="tom"><button className="nm-ic" onClick={() => setTr(tr - 1 < -6 ? 5 : tr - 1)} aria-label="Meio tom abaixo">−</button><b>{tom ? mostra(tom) : tr ? (tr > 0 ? `+${tr}` : tr) : 'Tom'}</b><button className="nm-ic" onClick={() => setTr(tr + 1 > 6 ? -5 : tr + 1)} aria-label="Meio tom acima">+</button>
          {tr !== 0 && <button className="nm-bt" onClick={gravarTom}>Gravar neste tom</button>}</span>
      </div>
      {alvo && <div className="nm-chs">{opcoes.map(a => <button key={a} className="nm-bt" aria-pressed={alvo.acorde === a} onClick={() => por(a)}>{mostra(a)}</button>)}
        <form onSubmit={e => { e.preventDefault(); if (outro.trim()) por(tr ? transpor(outro.trim(), -tr) : outro.trim()) }}><input value={outro} onChange={e => setOutro(e.target.value.replace(/[[\]]/g, ''))} placeholder="Outro" maxLength={16} aria-label="Outro acorde" autoCapitalize="characters" /></form>
        {alvo.acorde && <button className="nm-bt" onClick={() => por('')}>Tirar</button>}</div>}
    </div>
    <div className="el-letra nm-rola">{partes.map((s, i) => { const rep = repeteDe(partes, i), de = rep >= 0 ? rep : i
      return <section key={s.k}><h3>{s.nome}</h3><div className="el-cifra">{partes[de].letra.split('\n').map((l, y) => <p key={y}>{[...pedacos(l), null].map((x, z) => {
        const pos = x?.pos ?? semAcordes(l).length, ac = x?.acorde ?? ''
        if (x && !x.silaba && !ac) return <span key={z}><i />{x.texto}</span>
        const on = alvo?.i === de && alvo.linha === y && alvo.pos === pos
        return <button key={z} className={(on ? 'on' : '') + (x ? '' : ' fim')} aria-label={x ? `${x.texto.trim() || 'fim do verso'}${ac ? `, ${mostra(ac)}` : ''}` : 'Fim do verso'} onClick={() => setAlvo(on ? null : { i: de, linha: y, pos, silaba: x?.texto ?? '', acorde: ac })}><i>{ac && mostra(ac)}</i>{x?.texto || ' '}</button>
      })}</p>)}</div></section> })}</div>
  </>
}
