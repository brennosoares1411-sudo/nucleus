'use client'
// Estúdio · a letra: um bloco por parte (arrasta, duplica, foco), as rimas e a estrutura ao lado e, com "Cifra", o acorde em cada sílaba.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Copy, Expand, Trash2, X } from 'lucide-react'
import { cor as corCss } from '../../../base-musica'
import { campo as campoDoTom, transpor } from '@/lib/teoria'
import { pedacos } from '@/lib/cifra-linha'
import { COR_PARTE } from '@/lib/estudio'
import { porAcorde, semAcordes } from '@/lib/letra-acordes'
import { tipoPeloNome } from '@/lib/letra-texto'
import { esquema } from '@/lib/rimas'
import { Alca } from '../../comuns'
import type { MinhaRima } from '../../dados'
import { FaixaRimas, palavraNoCursor } from './rimas'

export type Parte = { k: string; nome: string; letra: string }
const mesmo = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
/** Parte vazia com o nome de uma anterior que tem letra repete aquela. */
export const repeteDe = (ps: Parte[], i: number) => ps[i].letra.trim() ? -1 : ps.findIndex((o, j) => j < i && o.letra.trim() && mesmo(o.nome, ps[i].nome))
const corParte = (nome: string) => ({ '--b': COR_PARTE[tipoPeloNome(nome)] }) as React.CSSProperties

type PropsBlocos = { partes: Parte[]; mudar: (i: number, puro: string) => void; focar: React.RefObject<string | null>; campo: React.RefObject<HTMLTextAreaElement | null>; setPalavra: (p: string) => void; abrirParte: (i: number) => void; foco: (i: number) => void; trocar: (de: number, para: number) => void; duplicar: (i: number) => void; apagar: (i: number) => void }
export function Blocos(x: PropsBlocos) {
  const { partes } = x
  return <div>{partes.map((s, i) => { const rep = repeteDe(partes, i)
    return <section key={s.k} id={`parte-${s.k}`} data-ordem className="el-bloco" style={corParte(s.nome)}>
      <header><Alca i={i} n={partes.length} nome={s.nome} trocar={x.trocar} /><button className="el-tag" onClick={() => x.abrirParte(i)} aria-label={`Ajustar ${s.nome}`}>{s.nome}</button><span className="el-cresce" />
        <button className="nm-ic" onClick={() => x.foco(i)} aria-label={`Escrever ${s.nome} em tela cheia`} title="Modo Foco"><Expand size={18} /></button><button className="nm-ic" onClick={() => x.duplicar(i)} aria-label={`Duplicar ${s.nome}`}><Copy size={18} /></button><button className="nm-ic" onClick={() => x.apagar(i)} aria-label={`Apagar ${s.nome}`}><Trash2 size={18} /></button></header>
      <Caixa s={s} mudar={t => x.mudar(i, t)} focar={x.focar} campo={x.campo} setPalavra={x.setPalavra} dica={rep >= 0 ? `Igual a ${partes[rep].nome}. Escreva para mudar só aqui` : 'Escreva aqui'} />
    </section> })}</div>
}
function Caixa({ s, mudar, focar, campo, setPalavra, dica }: { s: Parte; mudar: (t: string) => void; focar: PropsBlocos['focar']; campo: PropsBlocos['campo']; setPalavra: (p: string) => void; dica: string }) {
  const ref = useRef<HTMLTextAreaElement>(null), puro = semAcordes(s.letra)
  useLayoutEffect(() => {
    const e = ref.current!, caber = () => { e.style.height = '0'; e.style.height = `${e.scrollHeight}px` }
    caber()
    let l = e.clientWidth
    const o = new ResizeObserver(() => { if (e.clientWidth !== l) { l = e.clientWidth; caber() } }); o.observe(e.parentElement!)
    return () => o.disconnect()
  }, [puro])
  useLayoutEffect(() => {
    if (focar.current !== s.k) return
    focar.current = null
    const e = ref.current!; e.focus({ preventScroll: true }); e.setSelectionRange(puro.length, puro.length); e.closest('section')?.scrollIntoView({ block: 'nearest' })
  })
  const ver = (e: HTMLTextAreaElement) => { campo.current = e; setPalavra(palavraNoCursor(e.value, e.selectionStart)) }
  return <textarea ref={ref} data-parte={s.k} rows={1} value={puro} aria-label={s.nome} placeholder={dica} autoCapitalize="sentences" maxLength={20000} onChange={e => { mudar(e.target.value); ver(e.target) }} onSelect={e => ver(e.currentTarget)} onFocus={e => { campo.current = e.currentTarget }} />
}

const CORES_RIMA = ['#7cc4ff', '#ff9ac9', '#ffd166', '#9fe0b8', '#c9a6ff', '#ffb38a']
/** Ao lado da letra: o que já rima com o quê, sugestões para uma palavra e o mapa das partes. */
export function Lado({ musica, partes, minhas, palavra, setPalavra, usar, irPara, ajustar }: { musica: string; partes: Parte[]; minhas: MinhaRima[]; palavra: string; setPalavra: (p: string) => void; usar: (p: string) => void; irPara: (i: number) => void; ajustar: () => void }) {
  const grupos = useMemo(() => {
    const g = new Map<number, Set<string>>()
    for (const x of esquema(partes.flatMap(p => semAcordes(p.letra).split('\n')).filter(l => l.trim()))) if (x?.tipo) g.set(x.grupo, (g.get(x.grupo) ?? new Set()).add(x.palavra.toLowerCase()))
    return [...g.values()].map(s => [...s]).filter(s => s.length > 1)
  }, [partes])
  return <>
    <section><h3>Rimas</h3>
      {grupos.map((ps, n) => <div key={ps[0]} className="el-gr" style={{ '--r': CORES_RIMA[n % 6] } as React.CSSProperties}>{ps.map(p => <button key={p} aria-pressed={palavra.toLowerCase() === p} onClick={() => setPalavra(p)}>{p}</button>)}</div>)}
      {!grupos.length && <p className="nm-sv nm-pq">Quando duas linhas rimarem, elas se juntam aqui.</p>}
      <FaixaRimas musica={musica} palavra={palavra} minhas={minhas} usar={usar} />
    </section>
    <section><h3>Estrutura<button onClick={ajustar}>Ajustar</button></h3>
      <div className="el-mapa">{partes.map((s, i) => { const rep = repeteDe(partes, i), n = partes[rep >= 0 ? rep : i].letra.split('\n').filter(l => l.trim()).length; return <button key={s.k} style={corParte(s.nome)} onClick={() => irPara(i)}><span>{s.nome}</span><span className="nm-num">{n} {n === 1 ? 'linha' : 'linhas'}</span></button> })}</div>
    </section>
  </>
}

/** Modo Foco: só uma parte na tela inteira. */
export function Foco({ partes, i, cor, ir, mudar, fechar }: { partes: Parte[]; i: number; cor: string; ir: (i: number) => void; mudar: (i: number, puro: string) => void; fechar: () => void }) {
  const s = partes[i], ref = useRef<HTMLTextAreaElement>(null), caixa = useRef<HTMLDivElement>(null), f = useRef(fechar)
  f.current = fechar
  useEffect(() => { ref.current?.focus(); ref.current?.setSelectionRange(1e6, 1e6) }, [s.k])
  useEffect(() => {
    const t = (e: KeyboardEvent) => { if (e.key === 'Escape') f.current() }, v = window.visualViewport
    const caber = () => { if (v && caixa.current) { caixa.current.style.height = `${v.height}px`; caixa.current.style.top = `${v.offsetTop}px` } }
    window.addEventListener('keydown', t); v?.addEventListener('resize', caber); v?.addEventListener('scroll', caber); caber()
    return () => { window.removeEventListener('keydown', t); v?.removeEventListener('resize', caber); v?.removeEventListener('scroll', caber) }
  }, [])
  return createPortal(<div className="nm el-foco nm-cor" ref={caixa} role="dialog" aria-modal aria-label={`Modo Foco, ${s.nome}`} style={corCss(cor)}>
    <header><button className="nm-ic" disabled={!i} onClick={() => ir(i - 1)} aria-label="Parte anterior"><ChevronLeft size={24} /></button><b>{s.nome}</b><button className="nm-ic" disabled={i === partes.length - 1} onClick={() => ir(i + 1)} aria-label="Próxima parte"><ChevronRight size={24} /></button><span className="el-cresce" /><button className="nm-ic" onClick={fechar} aria-label="Sair do Modo Foco"><X size={24} /></button></header>
    <textarea ref={ref} value={semAcordes(s.letra)} onChange={e => mudar(i, e.target.value)} placeholder="Escreva aqui" aria-label={s.nome} maxLength={20000} autoCapitalize="sentences" />
  </div>, document.body)
}

type Alvo = { i: number; linha: number; pos: number; silaba: string; acorde: string }
/** A letra com os acordes em cima. */
export function Cifra({ partes, tom, tr, setTr, gravarTom, mudar }: { partes: Parte[]; tom: string | null; tr: number; setTr: (n: number) => void; gravarTom: () => void; mudar: (i: number, letra: string) => void }) {
  const [alvo, setAlvo] = useState<Alvo | null>(null)
  const [outro, setOutro] = useState('')
  const mostra = (a: string) => tr ? transpor(a, tr) : a
  const doTom = campoDoTom(tom).map(g => g.acorde)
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
    <div>{partes.map((s, i) => { const rep = repeteDe(partes, i), de = rep >= 0 ? rep : i
      return <section key={s.k} className="el-cf"><h3>{s.nome}</h3><div className="el-cifra">{partes[de].letra.split('\n').map((l, y) => <p key={y}>{[...pedacos(l), null].map((x, z) => {
        const pos = x?.pos ?? semAcordes(l).length, ac = x?.acorde ?? ''
        if (x && !x.silaba && !ac) return <span key={z}><i />{x.texto}</span>
        const on = alvo?.i === de && alvo.linha === y && alvo.pos === pos
        return <button key={z} className={(on ? 'on' : '') + (x ? '' : ' fim')} aria-label={x ? `${x.texto.trim() || 'fim do verso'}${ac ? `, ${mostra(ac)}` : ''}` : 'Fim do verso'} onClick={() => setAlvo(on ? null : { i: de, linha: y, pos, silaba: x?.texto ?? '', acorde: ac })}><i>{ac && mostra(ac)}</i>{x?.texto || ' '}</button>
      })}</p>)}</div></section> })}</div>
  </>
}
