'use client'
// Peças comuns do Estúdio, do Teclado e do Mural: painel (ao lado no PC, de baixo no celular), onda, paleta e opções.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { CORES_MUSICA } from '@/lib/cor-musica'
import './base-musica.css'

export const cor = (c: string) => ({ '--c': c }) as React.CSSProperties
export const tempo = (s: number | null | undefined) => { const n = Math.max(0, Math.floor(s || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` }

export function Painel({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const f = useRef(fechar)
  f.current = fechar
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, el = ref.current!
    if (!el.contains(document.activeElement)) el.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); f.current(); return }
      if (e.key !== 'Tab') return
      const fs = [...el.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href], [tabindex="0"]')].filter(x => !x.hasAttribute('disabled') && x.offsetParent)
      if (!fs.length) return
      const a = document.activeElement
      if (e.shiftKey && (a === fs[0] || a === el)) { e.preventDefault(); fs[fs.length - 1].focus() } else if (!e.shiftKey && a === fs[fs.length - 1]) { e.preventDefault(); fs[0].focus() }
    }
    el.addEventListener('keydown', tecla)
    const rolagem = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { el.removeEventListener('keydown', tecla); document.body.style.overflow = rolagem; antes?.focus?.({ preventScroll: true }) }
  }, [])
  return createPortal(<>
    <div className="nm-veu" onClick={fechar} />
    <div className="nm-p" ref={ref} role="dialog" aria-modal aria-label={titulo} tabIndex={-1} style={{ outline: 0 }}>
      <header><h2 className="titulo">{titulo}</h2><button className="nm-ic" onClick={fechar} aria-label="Fechar"><X size={22} /></button></header>
      <div className="nm-pc">{children}</div>
    </div>
  </>, document.body)
}

/** A onda do áudio. `pos` de 0 a 1 pinta o que já tocou; fora de `de`..`ate` (o corte) fica apagado. */
export function Onda({ picos, pos = 0, pular, de = 0, ate = 1, marcas = [], altura }: { picos: number[]; pos?: number; pular?: (f: number) => void; de?: number; ate?: number; marcas?: number[]; altura?: number }) {
  const lista = picos.length ? picos : Array(60).fill(12) as number[]
  const n = lista.length
  const ir = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); pular?.(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))) }
  return (
    <svg className={'nm-onda' + (pular ? ' pula' : '')} viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" style={altura ? { height: altura } : undefined}
      role={pular ? 'slider' : 'img'} aria-label="Onda do áudio" aria-valuemin={pular ? 0 : undefined} aria-valuemax={pular ? 100 : undefined} aria-valuenow={pular ? Math.round(pos * 100) : undefined} tabIndex={pular ? 0 : undefined}
      onPointerDown={pular ? e => { e.currentTarget.setPointerCapture(e.pointerId); ir(e) } : undefined} onPointerMove={pular ? e => { if (e.buttons) ir(e) } : undefined}
      onKeyDown={pular ? e => { if (e.key === 'ArrowRight') pular(Math.min(1, pos + .05)); else if (e.key === 'ArrowLeft') pular(Math.max(0, pos - .05)) } : undefined}>
      {lista.map((p, i) => { const h = Math.max(5, p), f = i / n; return <rect key={i} x={i + .15} width={.7} y={50 - h / 2} height={h} className={f < de || f >= ate ? 'fora' : f < pos ? 'ja' : undefined} /> })}
      {marcas.map((m, k) => <line key={k} x1={m * n} x2={m * n} y1="0" y2="100" />)}
    </svg>
  )
}

export function Cores({ atual, escolher }: { atual: string; escolher: (c: string) => void }) {
  return <div className="nm-pal" role="group" aria-label="Cor da música">{CORES_MUSICA.map((c, i) => <button key={c} type="button" aria-pressed={atual === c} aria-label={`Cor ${i + 1}`} style={{ background: c }} onClick={() => escolher(c)} />)}</div>
}

/** Botões de uma escolha só. */
export function Escolha<T extends string | number | boolean | null>({ opcoes, valor, mudar, rotulo }: { opcoes: (readonly [T, string])[]; valor: T; mudar: (v: T) => void; rotulo: string }) {
  return <div className="nm-ops" role="group" aria-label={rotulo}>{opcoes.map(([v, n]) => <button key={String(v)} type="button" className="nm-bt" aria-pressed={valor === v} onClick={() => mudar(v)}>{n}</button>)}</div>
}

/** Só no navegador (portais e áudio do aparelho não existem no servidor). */
export function useMontado() { const [m, set] = useState(false); useEffect(() => set(true), []); return m }
