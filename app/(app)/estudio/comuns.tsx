'use client'
// Estúdio · peças comuns: menu do alto, capa, status, estrelas, abas, ouvir e arrastar para ordenar.
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { GripVertical, Mic, Pause, Play, Plus, Star } from 'lucide-react'
import { useRodar } from '../mundo-comum'
import { tempo } from '../base-musica'
import { STATUS, type StatusMusica } from '@/lib/estudio'
import { novaMusica } from './acoes'
import type { Linha } from './dados'
import { useFonte } from './fonte'
import { Gravar } from './gravar'
import './estudio.css'

export type Aba = 'biblioteca' | 'projetos' | 'mural'
const ABAS: [Aba, string, string][] = [['biblioteca', 'Biblioteca', '/estudio'], ['projetos', 'Projetos', '/estudio?aba=projetos'], ['mural', 'Mural', '/estudio?aba=mural']]
type Curta = { id: string; titulo: string }

/** A moldura do Estúdio: o menu do alto (Biblioteca, Projetos, Mural), nova música e gravar. */
export function Alto({ aba, outras, gravar = false, escrever = false, children }: { aba: Aba; outras: Curta[]; gravar?: boolean; escrever?: boolean; children: React.ReactNode }) {
  const router = useRouter(), { rodar, ocupado } = useRodar()
  const [gravando, setGravando] = useState<null | 'toque' | 'link'>(gravar ? 'link' : null)
  const nova = () => rodar(async () => { const r = await novaMusica(); if (r.id) router.push(`/estudio/musica/${r.id}?parte=1`); return r })
  const feito = useRef(false)
  useEffect(() => { if (escrever && !feito.current) { feito.current = true; window.history.replaceState(null, '', '/estudio'); nova() } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="nm" data-faixa="estudio">
      <div className={'nm-pg gravavel' + (aba === 'mural' ? ' el-mural' : '')}>
        <header className="el-alto"><h1 className="titulo">Estúdio</h1>
          <nav aria-label="Estúdio">{ABAS.map(([k, n, h]) => <Link key={k} href={h} className="el-aba" aria-current={aba === k ? 'page' : undefined}>{n}</Link>)}</nav>
          <div className="fim"><button className="nm-bt" onClick={nova} disabled={ocupado} aria-label="Nova música"><Plus size={18} /><span>Nova música</span></button><button className="nm-bt el-rec el-pc" onClick={() => setGravando('toque')}><Mic size={18} />Gravar</button></div></header>
        {children}
        {aba !== 'mural' && <button className="nm-flu el-cel" onClick={() => setGravando('toque')}><Mic size={24} />Gravar</button>}
      </div>
      {gravando && <Gravar auto={gravando === 'toque'} outras={outras} fechar={() => { setGravando(null); if (gravar) window.history.replaceState(null, '', '/estudio') }} />}
    </main>
  )
}

export function Abas<T extends string>({ abas, atual, ir, rotulo }: { abas: (readonly [T, string])[]; atual: T; ir: (a: T) => void; rotulo: string }) {
  return <div className="el-abas" role="tablist" aria-label={rotulo}>{abas.map(([k, n]) => <button key={k} role="tab" className="el-aba" aria-selected={atual === k} onClick={() => ir(k)}>{n}</button>)}</div>
}

/** A capa: a cor da música e um desenho de onda só dela. */
export function Capa({ id, children }: { id: string; children?: React.ReactNode }) {
  let h = 7
  for (const x of id) h = (h * 31 + x.charCodeAt(0)) >>> 0
  const v = Array.from({ length: 18 }, (_, k) => { h = (h * 1103515245 + 12345) >>> 0; return (.25 + (h >>> 16) % 100 / 133) * (.55 + .45 * Math.sin((k + 1) / 19 * Math.PI)) })
  return <span className="el-capa"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{v.map((a, k) => <rect key={k} x={10 + k * 4.5} y={Math.round((50 - a * 36) * 10) / 10} width="2.8" height={Math.round(a * 720) / 10} rx="1.4" />)}</svg>{children}</span>
}
export const Selo = ({ s }: { s: StatusMusica }) => <span className="el-selo" style={{ '--s': STATUS[s][1] } as React.CSSProperties}>{STATUS[s][0]}</span>
export function Estrelas({ n, mudar }: { n: number; mudar?: (n: number) => void }) {
  return <span className="el-estrelas" role={mudar ? 'group' : 'img'} aria-label={`${n} de 5 estrelas`}>{[1, 2, 3, 4, 5].map(k => mudar ? <button key={k} aria-label={`${k} ${k === 1 ? 'estrela' : 'estrelas'}`} aria-pressed={k <= n} onClick={() => mudar(k === n ? 0 : k)}><Star size={19} fill={k <= n ? 'currentColor' : 'none'} /></button> : <Star key={k} size={15} fill={k <= n ? 'currentColor' : 'none'} />)}</span>
}
export const ficha = (l: { bpm: number | null; tom: string | null }) => [l.bpm && `${String(Math.round(l.bpm * 10) / 10).replace('.', ',')} BPM`, l.tom].filter(Boolean).join(', ')

/** Um áudio por vez; com fila, toca o próximo quando um acaba. */
export function useOuvir(avisar: (m: string) => void) {
  const [a, setA] = useState<Linha['audio']>(null), [on, setOn] = useState(false), [t, setT] = useState(0), src = useFonte(a), el = useRef<HTMLAudioElement>(null), fila = useRef<NonNullable<Linha['audio']>[]>([])
  const seguir = () => { const p = fila.current.shift(); setOn(false); setT(0); if (p) setA(p) }
  useEffect(() => { if (src) void el.current?.play().catch(() => setOn(false)); else if (src === null && a) { avisar('Este áudio ainda está no aparelho onde foi gravado.'); if (fila.current.length) seguir(); else setA(null) } }, [src]) // eslint-disable-line react-hooks/exhaustive-deps
  const alternar = () => { if (el.current?.paused) void el.current.play(); else el.current?.pause() }
  const ouvir = (x: Linha['audio'], depois: NonNullable<Linha['audio']>[] = []) => { fila.current = [...depois]; if (x && a?.id === x.id) return alternar(); setT(0); setA(x) }
  const no = <>{src && <audio ref={el} src={src} onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={e => setT(e.currentTarget.currentTime)} onEnded={seguir} onError={() => { setOn(false); avisar('Não deu para tocar este áudio aqui.') }} />}
    {a && <div className="el-toca el-mini"><button className="nm-play peq" onClick={alternar} aria-label={on ? 'Pausar' : 'Tocar'}>{on ? <Pause size={18} /> : <Play size={18} />}</button><span className="x"><b>{a.titulo}</b><small className="nm-num">{tempo(t)} de {tempo(a.duracao)}</small></span><button className="nm-bt" onClick={() => { fila.current = []; el.current?.pause(); setA(null) }}>Fechar</button></div>}</>
  return { ouvir, no, tocando: (x: Linha['audio']) => Boolean(x && on && a?.id === x.id) }
}

/** Alça de arrastar numa lista vertical: troca de lugar enquanto passa por cima. As setas do teclado também movem. */
export function Alca({ i, n, trocar, soltar, nome }: { i: number; n: number; trocar: (de: number, para: number) => void; soltar?: () => void; nome: string }) {
  const ref = useRef<HTMLButtonElement>(null), vivo = useRef({ i, n, trocar, soltar }); vivo.current = { i, n, trocar, soltar }
  return <button ref={ref} type="button" className="nm-ic el-alca" aria-label={`Mover ${nome}`} title="Arraste, ou use as setas"
    onKeyDown={e => { const p = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (p < 0 || p >= n) return; e.preventDefault(); trocar(i, p); soltar?.() }}
    onPointerDown={e => {
      e.preventDefault()
      const item = ref.current!.closest<HTMLElement>('[data-ordem]')!, id = e.pointerId
      let mexeu = false
      item.classList.add('arrasta')
      const mv = (v: PointerEvent) => {
        if (v.pointerId !== id) return
        const { i: k, n: total, trocar: f } = vivo.current, irmaos = [...item.parentElement!.querySelectorAll<HTMLElement>(':scope > [data-ordem]')], eu = item.getBoundingClientRect(), ant = irmaos[k - 1]?.getBoundingClientRect(), pro = irmaos[k + 1]?.getBoundingClientRect()
        if (ant && k > 0 && v.clientY < eu.top && v.clientY < ant.top + eu.height) { mexeu = true; f(k, k - 1) }
        else if (pro && k < total - 1 && v.clientY > eu.bottom && v.clientY > eu.top + pro.height) { mexeu = true; f(k, k + 1) }
        const rola = item.closest<HTMLElement>('.nm-rola'), r = rola?.getBoundingClientRect()
        if (rola && r) { if (v.clientY < r.top + 50) rola.scrollTop -= 12; else if (v.clientY > r.bottom - 50) rola.scrollTop += 12 }
      }
      const up = (v: PointerEvent) => { if (v.pointerId !== id) return; item.classList.remove('arrasta'); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); if (mexeu) vivo.current.soltar?.() }
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
    }}><GripVertical size={20} /></button>
}
export const moverNa = <T,>(l: T[], de: number, para: number) => { const n = [...l]; n.splice(para, 0, ...n.splice(de, 1)); return n }
