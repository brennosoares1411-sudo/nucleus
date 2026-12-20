'use client'
// As visões da Agenda: grade de horas (dia, 4 dias, semana), mês e programação. Arrastar cria, move e estica.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Cake, Check, Video } from 'lucide-react'
import type { Item, Tarefa } from '@/lib/agenda'
import type { CartaDia } from '@/lib/gmail'
import { SeloCorreio } from './correio'
import { diaDaSemana, somarDias } from '@/lib/linguagem'
import { colunas, dn, estilo, hm, hmC, limitar, mesDe, ordem, PXH, ret, SEM, snap, tinta, type Ret } from './util'

export type Comum = {
  correio?: Record<string, CartaDia[]>
  hoje: string
  agora: { data: string; minuto: number } | null
  sel: string | null
  podeMover: (i: Item) => boolean
  aoAbrir: (i: Item, el: Element) => void
  aoDia: (d: string) => void
  aoSoltar: (chave: string, data: string, ini: number | null | undefined) => void
  aoConcluir: (t: Tarefa) => void
  aoNovoDiaTodo: (data: string, el: Element) => void
}

const corDe = (i: Item) => estilo({ '--c': i.cor, '--t': tinta(i.cor) })
const feita = (i: Item) => Boolean(i.tarefa?.concluida_em)

/** Alvo de soltar (arrastar e soltar do navegador): tarefas do painel, faixas do dia todo e chips do mês. */
function soltavel(aoSoltar: Comum['aoSoltar'], data: string, modo: 'hora' | 'dia' | 'manter') {
  return {
    onDragOver: (e: React.DragEvent<HTMLElement>) => { if (e.dataTransfer.types.includes('text/nucleus')) { e.preventDefault(); e.currentTarget.classList.add('sobre') } },
    onDragLeave: (e: React.DragEvent<HTMLElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) e.currentTarget.classList.remove('sobre') },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      e.preventDefault(); e.currentTarget.classList.remove('sobre')
      const k = e.dataTransfer.getData('text/nucleus')
      if (!k) return
      const top = e.currentTarget.getBoundingClientRect().top
      aoSoltar(k, data, modo === 'hora' ? limitar(snap((e.clientY - top) / PXH * 60 - 15), 0, 1410) : modo === 'dia' ? null : undefined)
    },
  }
}
const arrastavel = (i: Item, pode: boolean) => pode ? { draggable: true, onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData('text/nucleus', i.chave); e.dataTransfer.effectAllowed = 'move' } } : {}

function Chk({ i, aoConcluir }: { i: Item; aoConcluir: Comum['aoConcluir'] }) {
  if (!i.tarefa) return null
  return <button type="button" className="g-chk" aria-label={feita(i) ? 'Reabrir' : 'Concluir'} onPointerDown={e => e.stopPropagation()}
    onClick={e => { e.stopPropagation(); aoConcluir(i.tarefa!) }}><Check size={11} strokeWidth={3.5} /></button>
}

export function Chip({ i, leve, c }: { i: Item; leve?: boolean; c: Comum }) {
  const comHora = leve && i.ini != null
  return (
    <div role="button" tabIndex={0} className={`g-chip${comHora ? ' leve' : ''}${feita(i) ? ' feita' : ''}${c.sel === i.chave ? ' sel' : ''}`} style={corDe(i)} data-chave={i.chave}
      {...arrastavel(i, c.podeMover(i))} onClick={e => { e.stopPropagation(); c.aoAbrir(i, e.currentTarget) }}
      onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget) c.aoAbrir(i, e.currentTarget) }}>
      <Chk i={i} aoConcluir={c.aoConcluir} />{i.tipo === 'aniversario' && <Cake size={12} />}
      {comHora && <span>{hmC(i.ini!)}</span>}<b>{i.titulo}</b>
    </div>
  )
}

type Arraste = {
  modo: 'criar?' | 'criar' | 'mover?' | 'mover' | 'esticar' | 'nada'
  x0: number; y0: number; tipo: string; col: HTMLElement; d: string; ini: number; fim: number
  i?: Item; el?: HTMLElement; off?: number; d0?: string; ini0?: number; fim0?: number
}
type Fantasma = { chave?: string; data: string; ini: number; fim: number }

type PropsGrade = Comum & {
  dias: string[]; itens: Item[]; temp: Fantasma | null; tempo: (d: string) => string; popAberto: boolean
  rolagem: React.RefObject<number | null>
  aoCriar: (data: string, ini: number, fim: number, ancora: Ret) => void
  aoMover: (i: Item, data: string, ini: number, fim: number) => void
  aoFecharPop: () => void
}

export function Grade(g: PropsGrade) {
  const rol = useRef<HTMLDivElement>(null)
  const [sb, setSb] = useState(0)
  const [fant, setFant] = useState<Fantasma | null>(null)
  const ar = useRef<Arraste | null>(null)
  const atual = useRef(g)
  atual.current = g

  // Abre perto da hora atual (ou às 7h) e lembra onde parou ao trocar de visão.
  useLayoutEffect(() => {
    const r = rol.current!
    const { rolagem, dias, hoje, agora } = atual.current
    r.scrollTop = rolagem.current ?? (dias.includes(hoje) && agora ? Math.max(0, (agora.minuto / 60 - 2) * PXH) : 7 * PXH)
    setSb(r.offsetWidth - r.clientWidth)
  }, [])

  useEffect(() => {
    const minDe = (col: HTMLElement, y: number) => limitar((y - col.getBoundingClientRect().top) / PXH * 60, 0, 1440)
    const colEm = (x: number, y: number) => document.elementsFromPoint(x, y).find(e => (e as HTMLElement).dataset?.col) as HTMLElement | undefined
    const ancora = (col: HTMLElement, ini: number): Ret => { const r = col.getBoundingClientRect(), y = r.top + ini / 60 * PXH; return { left: r.left, right: r.right, top: y, bottom: y + PXH } }
    const mover = (e: PointerEvent) => {
      const a = ar.current, g = atual.current
      if (!a || a.modo === 'nada') return
      const longe = Math.hypot(e.clientX - a.x0, e.clientY - a.y0) > 5
      if ((a.modo === 'criar?' || a.modo === 'mover?') && longe) {
        // No toque, arrastar é rolar a tela (como no Google do celular).
        if (a.tipo !== 'mouse' || (a.modo === 'mover?' && !g.podeMover(a.i!))) { ar.current = null; return }
        a.modo = a.modo === 'criar?' ? 'criar' : 'mover'
        g.aoFecharPop()
      }
      if (a.modo === 'criar') { a.fim = Math.max(a.ini + 15, snap(minDe(a.col, e.clientY))); setFant({ data: a.d, ini: a.ini, fim: a.fim }) }
      if (a.modo === 'mover') {
        const col = colEm(e.clientX, e.clientY)
        if (!col) return
        const dur = a.fim0! - a.ini0!
        a.d = col.dataset.col!; a.ini = limitar(snap(minDe(col, e.clientY) - a.off!), 0, 1440 - dur); a.fim = a.ini + dur
        setFant({ chave: a.i!.chave, data: a.d, ini: a.ini, fim: a.fim })
      }
      if (a.modo === 'esticar') { a.fim = Math.max(a.ini0! + 15, snap(minDe(a.col, e.clientY))); setFant({ chave: a.i!.chave, data: a.d, ini: a.ini0!, fim: a.fim }) }
    }
    const soltar = () => {
      const a = ar.current, g = atual.current
      ar.current = null
      if (!a) return
      setFant(null)
      if (a.modo === 'criar') g.aoCriar(a.d, a.ini, a.fim, ancora(a.col, a.ini))
      else if (a.modo === 'criar?') { const ini = Math.min(snap(a.ini), 1380); g.aoCriar(a.d, ini, ini + 60, ancora(a.col, ini)) }
      else if (a.modo === 'mover?') g.aoAbrir(a.i!, a.el!)
      else if (a.modo === 'mover' && (a.d !== a.d0 || a.ini !== a.ini0)) g.aoMover(a.i!, a.d, a.ini, a.fim)
      else if (a.modo === 'esticar' && a.fim !== a.fim0) g.aoMover(a.i!, a.d, a.ini0!, a.fim)
    }
    const cancelar = () => { ar.current = null; setFant(null) }
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', cancelar)
    return () => { removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', cancelar) }
  }, [])

  const apertar = (e: React.PointerEvent<HTMLDivElement>, d: string) => {
    if (e.button) return
    const alvo = e.target as HTMLElement, col = e.currentTarget
    if (alvo.closest('.g-chk')) return
    const minuto = limitar((e.clientY - col.getBoundingClientRect().top) / PXH * 60, 0, 1440)
    const base = { x0: e.clientX, y0: e.clientY, tipo: e.pointerType, col, d }
    const evEl = alvo.closest<HTMLElement>('[data-chave]')
    const i = evEl ? g.itens.find(x => x.chave === evEl.dataset.chave) : undefined
    if (e.pointerType === 'mouse') e.preventDefault() // sem selecionar texto ao arrastar
    if (i && evEl) {
      const ini = i.ini!, fim = Math.max(i.fim ?? ini + 30, ini + 15)
      const meio = { i, el: evEl, d0: d, ini0: ini, fim0: fim, ini, fim }
      if (alvo.closest('.rs') && g.podeMover(i)) { ar.current = { ...base, ...meio, modo: 'esticar', tipo: 'mouse' }; g.aoFecharPop(); return }
      ar.current = { ...base, ...meio, modo: 'mover?', off: minuto - ini }
      return
    }
    // Clicar fora com um balão aberto só fecha o balão (como no Google).
    ar.current = { ...base, modo: g.popAberto ? 'nada' : 'criar?', ini: snap(minuto - 7), fim: 0 }
  }

  const n = g.dias.length
  const comHora = g.itens.filter(i => i.ini != null)
  const mostrados = fant?.chave ? comHora.map(i => i.chave === fant.chave ? { ...i, data: fant.data, ini: fant.ini, fim: fant.fim } : i) : comHora
  const novo = fant && !fant.chave ? fant : g.temp

  return (
    <>
      <div className="g-cab" style={estilo({ '--n': n, '--sb': `${sb}px` })}>
        <div />
        {g.dias.map(d => (
          <div key={d} className={d === g.hoje ? 'hj' : ''}>
            <small>{SEM[diaDaSemana(d)]}</small>
            <b role="button" tabIndex={0} onClick={() => g.aoDia(d)} onKeyDown={e => e.key === 'Enter' && g.aoDia(d)} aria-label={`Ver o dia ${dn(d)}`}>{dn(d)}</b>
            <span className="g-tempo">{g.tempo(d)}</span>
            {g.dias.length > 1 && <SeloCorreio cartas={g.correio?.[d]} aoClicar={() => g.aoDia(d)} />}
          </div>))}
      </div>
      <div className="g-topd" style={estilo({ '--n': n, '--sb': `${sb}px` })}>
        <div>GMT-03</div>
        {g.dias.map(d => (
          <div key={d} {...soltavel(g.aoSoltar, d, 'dia')} onClick={e => e.target === e.currentTarget && g.aoNovoDiaTodo(d, e.currentTarget)}>
            {g.itens.filter(i => i.data === d && i.ini == null).sort(ordem).map(i => <Chip key={i.chave} i={i} c={g} />)}
          </div>))}
      </div>
      <div className="g-rol" ref={rol} onScroll={e => { g.rolagem.current = e.currentTarget.scrollTop }}>
        <div className="g-grid" style={estilo({ '--n': n })}>
          <div className="g-hrs">{Array.from({ length: 24 }, (_, h) => <span key={h}>{h ? `${h}h` : ''}</span>)}</div>
          {g.dias.map(d => {
            const l = mostrados.filter(i => i.data === d).sort(ordem)
            const pos = colunas(l)
            return (
              <div key={d} className={`g-col${d < g.hoje ? ' passou' : ''}`} data-col={d} onPointerDown={e => apertar(e, d)} {...soltavel(g.aoSoltar, d, 'hora')}>
                {l.map(i => <Bloco key={i.chave} i={i} p={pos.get(i.chave)!} d={d} g={g} arrasta={fant?.chave === i.chave} />)}
                {novo && novo.data === d && (
                  <div className="g-ev temp" style={estilo({ '--c': '#039be5', '--t': '#fff', top: novo.ini / 60 * PXH, height: Math.max(18, (novo.fim - novo.ini) / 60 * PXH - 2), left: 2, width: 'calc(100% - 6px)' })}>
                    <b>(Sem título)</b><span className="h">{hm(novo.ini)} – {hm(novo.fim)}</span></div>)}
                {g.agora?.data === d && <div className="g-agora" style={{ top: g.agora.minuto / 60 * PXH }} />}
              </div>)
          })}
        </div>
      </div>
    </>
  )
}

function Bloco({ i, p, d, g, arrasta }: { i: Item; p: { c: number; n: number }; d: string; g: PropsGrade; arrasta: boolean }) {
  const fim = Math.max(i.fim ?? i.ini! + 30, i.ini! + 15), dur = fim - i.ini!
  const e = i.evento
  const passou = d < g.hoje || (d === g.agora?.data && fim <= g.agora.minuto)
  const cls = ['g-ev', dur <= 45 && 'curto', passou && !arrasta && 'passou', feita(i) && 'feita', arrasta && 'arrasta', g.sel === i.chave && 'sel', i.chave.startsWith('novo:') && 'salvando',
    e?.minha_resposta === 'needsAction' && 'pend', e?.minha_resposta === 'declined' && 'recus', e?.minha_resposta === 'tentative' && 'talvez'].filter(Boolean).join(' ')
  const s = estilo({ '--c': i.cor, '--t': tinta(i.cor), top: i.ini! / 60 * PXH, height: Math.max(18, dur / 60 * PXH - 2),
    left: arrasta ? 2 : `calc(${p.c / p.n * 100}% + 1px)`, width: arrasta ? 'calc(100% - 6px)' : `calc(${100 / p.n}% - ${p.n > 1 ? 2 : 6}px)` })
  const titulo = <>{i.tipo === 'aniversario' && <Cake size={12} />}<b>{i.titulo}</b></>
  return (
    <div className={cls} style={s} data-chave={i.chave} role="button" tabIndex={0} aria-label={`${i.titulo}, ${hm(i.ini!)}`}
      onKeyDown={x => x.key === 'Enter' && g.aoAbrir(i, x.currentTarget)}>
      {dur <= 45
        ? <><Chk i={i} aoConcluir={g.aoConcluir} />{titulo}<span className="h">{hm(i.ini!)}</span></>
        : <>{i.tarefa ? <span className="g-tk"><Chk i={i} aoConcluir={g.aoConcluir} />{titulo}</span> : titulo}
          <span className="h">{hm(i.ini!)} – {hm(fim)}</span>
          {dur >= 90 && e?.local && <span className="h">{e.local}</span>}
          {dur >= 90 && e?.meet_url && <span className="h"><Video size={12} style={{ verticalAlign: -2 }} /> Meet</span>}</>}
      {!i.tarefa && g.podeMover(i) && <span className="rs" />}
    </div>
  )
}

export function Mes({ foco, itens, celular, c }: { foco: string; itens: Item[]; celular: boolean; c: Comum }) {
  const ini = somarDias(`${foco.slice(0, 7)}-01`, -diaDaSemana(`${foco.slice(0, 7)}-01`))
  const grade = useRef<HTMLDivElement>(null)
  const [max, setMax] = useState(3)
  useEffect(() => {
    const el = grade.current!
    const o = new ResizeObserver(() => setMax(Math.max(1, Math.floor((el.clientHeight / 6 - 34) / (celular ? 16 : 22)))))
    o.observe(el); return () => o.disconnect()
  }, [celular])
  return (
    <div className="g-mes">
      <div className="g-mes-sem">{SEM.map(s => <span key={s}>{s}</span>)}</div>
      <div className="g-mes-g" ref={grade}>
        {Array.from({ length: 42 }, (_, n) => somarDias(ini, n)).map(d => {
          const l = itens.filter(i => i.data === d).sort(ordem)
          const cabe = l.length > max ? max - 1 : max
          return (
            <div key={d} className={`g-md${d.slice(5, 7) !== foco.slice(5, 7) ? ' fora' : ''}${d === c.hoje ? ' hj' : ''}`} {...soltavel(c.aoSoltar, d, 'manter')}
              onClick={e => c.aoNovoDiaTodo(d, e.currentTarget)}>
              <button type="button" className="dn" onClick={e => { e.stopPropagation(); c.aoDia(d) }}>{dn(d) === 1 ? `${dn(d)} ${mesDe(d).slice(0, 3)}` : dn(d)}</button>
              <SeloCorreio cartas={c.correio?.[d]} aoClicar={() => c.aoDia(d)} />
              {l.slice(0, cabe).map(i => <Chip key={i.chave} i={i} leve c={c} />)}
              {l.length > cabe && <button type="button" className="mais" onClick={e => { e.stopPropagation(); c.aoDia(d) }}>+{l.length - cabe} mais</button>}
            </div>)
        })}
      </div>
    </div>
  )
}

export function Prog({ itens, vazio, c }: { itens: Item[]; vazio: string; c: Comum }) {
  const dias = [...new Set(itens.map(i => i.data))].filter(Boolean).sort()
  if (!dias.length) return <div className="g-vazio">{vazio}</div>
  return (
    <div className="g-prog">
      {dias.map(d => (
        <section key={d} className={`g-pd${d === c.hoje ? ' hj' : ''}`}>
          <h3><b role="button" tabIndex={0} onClick={() => c.aoDia(d)} onKeyDown={e => e.key === 'Enter' && c.aoDia(d)}>{dn(d)}</b>
            <small>{mesDe(d).slice(0, 3).toUpperCase()}, {SEM[diaDaSemana(d)]}{d.slice(0, 4) !== c.hoje.slice(0, 4) ? ` ${d.slice(0, 4)}` : ''}</small></h3>
          <div>{itens.filter(i => i.data === d).sort(ordem).map(i => (
            <button type="button" key={i.chave} className={`g-pl${feita(i) ? ' feita' : ''}`} style={corDe(i)} onClick={e => c.aoAbrir(i, e.currentTarget)}>
              <i /><span className="h">{i.ini == null ? 'Dia inteiro' : i.tarefa ? hm(i.ini) : `${hm(i.ini)} – ${hm(i.fim ?? i.ini + 30)}`}</span>
              <span><b>{i.titulo}</b>{(i.evento?.local || i.tarefa) && <small>{i.evento?.local ?? 'Tarefa'}</small>}</span>
            </button>))}</div>
        </section>))}
    </div>
  )
}

export { ret }
