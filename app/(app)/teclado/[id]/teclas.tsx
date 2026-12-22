'use client'
// O teclado na tela e as notas caindo até ele. Os dois usam a mesma geometria, em larguras de tecla branca.
import { useEffect, useRef } from 'react'
import { NOTA_PT } from '@/lib/teoria'
import type { Evento, Toque } from '@/lib/teclado'

const BRANCA = [true, false, true, false, true, true, false, true, false, true, false, true]
export const ehBranca = (n: number) => BRANCA[((n % 12) + 12) % 12]

/** Só as teclas que a parte usa (com um mínimo, para ficarem grandes no celular). `hi` não entra. */
export function faixaDeTeclas(notas: number[], minimo: number): [number, number] {
  let lo = notas.length ? Math.min(...notas) : 60, hi = notas.length ? Math.max(...notas) : 60
  while (hi - lo < minimo) { if (lo > 21) lo--; if (hi - lo < minimo) hi++ }
  while (!ehBranca(lo)) lo--
  while (!ehBranca(hi)) hi++
  return [lo, hi + 1]
}

/** Posição da tecla em larguras de tecla branca: [esquerda, largura]. */
export function geometria(lo: number, hi: number) {
  const brancas: number[] = []
  for (let n = lo; n < hi; n++) if (ehBranca(n)) brancas.push(n)
  const x = (n: number): [number, number] => {
    const i = brancas.filter(b => b < n).length
    return ehBranca(n) ? [i, 1] : [i - 0.3, 0.6]
  }
  return { largura: brancas.length, brancas, x }
}

export type Acesa = { mao: 'd' | 'e'; dedo?: number }

export function Teclas({ lo, hi, acesas, nomes = false, aoTocar, aoSoltar }: { lo: number; hi: number; acesas: Map<number, Acesa>; nomes?: boolean; aoTocar?: (n: number) => void; aoSoltar?: (n: number) => void }) {
  const g = geometria(lo, hi), pretas: number[] = []
  for (let n = lo; n < hi; n++) if (!ehBranca(n)) pretas.push(n)
  const tecla = (n: number, preta: boolean) => {
    const a = acesas.get(n), [x, w] = g.x(n)
    return (
      <button key={n} type="button" tabIndex={-1} aria-label={NOTA_PT[n % 12]} className={(preta ? 'pt ' : '') + (a ? `on ${a.mao}` : '')} style={preta ? { left: `${x / g.largura * 100}%`, width: `${w / g.largura * 100}%` } : undefined}
        onPointerDown={aoTocar && (e => { e.preventDefault(); aoTocar(n) })} onPointerUp={() => aoSoltar?.(n)} onPointerCancel={() => aoSoltar?.(n)} onPointerLeave={e => { if (e.buttons) aoSoltar?.(n) }}>
        {a?.dedo && <small>{a.dedo}</small>}{(a || (nomes && !preta)) && <span>{NOTA_PT[n % 12]}</span>}
      </button>)
  }
  return <div className="tq-teclas" role="group" aria-label="Teclado">{g.brancas.map(n => tecla(n, false))}{pretas.map(n => tecla(n, true))}</div>
}

type PropsCair = { lo: number; hi: number; toques: Toque[]; eventos: { e: Evento; nome: string }[]; pos: React.RefObject<number>; ini: number; fim: number; porCompasso: number }

/** Notas caindo: a linha do agora fica embaixo, encostada no teclado. */
export function Caindo(props: PropsCair) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pr = useRef(props)
  pr.current = props
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext('2d')!, VIS = 7
    let raf = 0
    const desenhar = () => {
      const { lo, hi, toques, eventos, pos, ini, fim, porCompasso } = pr.current
      const cs = getComputedStyle(cv), tinta = cs.color, fundo = cs.getPropertyValue('--fundo').trim() || '#fff'
      const g = geometria(lo, hi), dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H)
      const u = W / g.largura, p = pos.current, y = (b: number) => H - (b - p) / VIS * H
      ctx.strokeStyle = tinta; ctx.globalAlpha = .22; ctx.lineWidth = 1
      for (let b = Math.ceil(p - 1); b < p + VIS + 1; b++) if (b % porCompasso === 0) { ctx.beginPath(); ctx.moveTo(0, y(b)); ctx.lineTo(W, y(b)); ctx.stroke() }
      ctx.font = '700 15px Archivo, system-ui, sans-serif'; ctx.textAlign = 'center'
      for (const t of toques) {
        if (t.b + t.d < p || t.b > p + VIS || t.b < ini || t.b >= fim) continue
        const [x, w] = g.x(t.n), y1 = y(Math.min(t.b + t.d, fim)), h = Math.max(6, y(t.b) - y1 - 3)
        // a esquerda vazada, a direita cheia: dá para separar as mãos sem depender de cor
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.roundRect(x * u + 2, y1, w * u - 4, h, 7)
        if (t.mao === 'd') { ctx.fillStyle = tinta; ctx.fill() } else { ctx.globalAlpha = .3; ctx.fillStyle = tinta; ctx.fill(); ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.stroke() }
        if (h > 24) { ctx.fillStyle = t.mao === 'd' ? fundo : tinta; ctx.fillText(NOTA_PT[t.n % 12], (x + w / 2) * u, y1 + h - 8, w * u - 4) }
      }
      ctx.textAlign = 'left'; ctx.font = '800 20px Archivo, system-ui, sans-serif'; ctx.fillStyle = tinta; ctx.globalAlpha = 1
      for (const { e, nome } of eventos) if (e.b >= p - .2 && e.b < p + VIS && e.b >= ini && e.b < fim) ctx.fillText(nome, 8, Math.max(20, y(e.b) - 6))
      raf = requestAnimationFrame(desenhar)
    }
    raf = requestAnimationFrame(desenhar)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} className="tq-cair" role="img" aria-label="Notas caindo" />
}
