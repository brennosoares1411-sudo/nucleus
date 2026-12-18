'use client'
// Teclado na tela e o rolo (notas caindo até ele). Os dois usam a mesma geometria, em larguras de tecla branca.
import { useEffect, useRef } from 'react'
import { NOTA_PT } from '@/lib/teoria'
import type { Evento, Toque } from '@/lib/teclado'

const BRANCA = [true, false, true, false, true, true, false, true, false, true, false, true]
export const ehBranca = (n: number) => BRANCA[((n % 12) + 12) % 12]
export const COR = { d: '#ff4fb0', e: '#5b8cff' }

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

export function Teclas({ lo, hi, acesas, nomes, aoTocar }: { lo: number; hi: number; acesas: Map<number, Acesa>; nomes: boolean; aoTocar: (n: number) => void }) {
  const g = geometria(lo, hi), H = 5.2
  const pretas: number[] = []
  for (let n = lo; n < hi; n++) if (!ehBranca(n)) pretas.push(n)
  const tecla = (n: number, branca: boolean) => {
    const [x, w] = g.x(n), a = acesas.get(n), h = branca ? H : H * 0.62
    return (
      <g key={n} className="tk-tecla" onPointerDown={e => { e.preventDefault(); aoTocar(n) }}>
        <rect x={x + (branca ? 0.03 : 0)} y={0} width={w - (branca ? 0.06 : 0)} height={h} rx={0.12} fill={a ? COR[a.mao] : branca ? 'var(--tk-branca)' : 'var(--tk-preta)'} />
        {a?.dedo && <text x={x + w / 2} y={h - (branca ? 0.95 : 0.5)} textAnchor="middle" fontSize={branca ? 0.62 : 0.5} fontWeight={800} fill="#000">{a.dedo}</text>}
        {branca && (nomes || n % 12 === 0) && <text x={x + w / 2} y={H - 0.25} textAnchor="middle" fontSize={0.34} fill={a ? '#000' : 'var(--suave)'}>{NOTA_PT[n % 12]}{n % 12 === 0 ? Math.floor(n / 12) - 1 : ''}</text>}
      </g>
    )
  }
  return (
    <svg className="tk-teclas" viewBox={`0 0 ${g.largura} ${H}`} preserveAspectRatio="none" role="group" aria-label="Teclado">
      {g.brancas.map(n => tecla(n, true))}
      {pretas.map(n => tecla(n, false))}
    </svg>
  )
}

/** Rolo vertical: a linha do "agora" fica embaixo, encostada no teclado. `pos` é lido a cada quadro. */
export function Rolo({ lo, hi, toques, eventos, nomes, pos, ini, fim, porCompasso }: {
  lo: number; hi: number; toques: Toque[]; eventos: { e: Evento; nome: string }[]; nomes: boolean
  pos: React.RefObject<number>; ini: number; fim: number; porCompasso: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    const g = geometria(lo, hi), VIS = 7
    let raf = 0
    const cores = () => { const cs = getComputedStyle(cv); return { linha: cs.getPropertyValue('--tk-linha').trim() || '#ddd', faixa: cs.getPropertyValue('--tk-faixa').trim() || '#0000000a', texto: cs.getPropertyValue('--tk-texto').trim() || '#666' } }
    let c = cores()
    const tema = new MutationObserver(() => { c = cores() })
    tema.observe(document.documentElement, { attributes: true })
    const desenhar = () => {
      const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const u = W / g.largura, p = pos.current, y = (b: number) => H - (b - p) / VIS * H
      for (let n = lo; n < hi; n++) if (!ehBranca(n)) { const [x, w] = g.x(n); ctx.fillStyle = c.faixa; ctx.fillRect(x * u, 0, w * u, H) }
      ctx.strokeStyle = c.linha; ctx.lineWidth = 1
      for (let b = Math.ceil(p - 1); b < p + VIS + 1; b++) {
        if (b % porCompasso) continue
        ctx.beginPath(); ctx.moveTo(0, y(b)); ctx.lineTo(W, y(b)); ctx.stroke()
      }
      ctx.font = '800 12px Archivo, system-ui, sans-serif'; ctx.fillStyle = c.texto
      for (const { e, nome } of eventos) if (e.b >= p - 1 && e.b < p + VIS && e.b >= ini && e.b < fim) ctx.fillText(nome, 6, y(e.b) - 4)
      for (const t of toques) {
        if (t.b + t.d < p || t.b > p + VIS || t.b < ini || t.b >= fim) continue
        const [x, w] = g.x(t.n), y1 = y(Math.min(t.b + t.d, fim)), y0 = y(t.b), h = Math.max(4, y0 - y1 - 2), sk = Math.min(6, w * u * 0.2)
        ctx.fillStyle = COR[t.mao]
        ctx.beginPath(); ctx.moveTo(x * u + 1 + sk, y1); ctx.lineTo((x + w) * u - 1 + sk, y1); ctx.lineTo((x + w) * u - 1, y1 + h); ctx.lineTo(x * u + 1, y1 + h); ctx.closePath(); ctx.fill()
        if (t.dedo && h > 16) { ctx.fillStyle = '#000'; ctx.font = '800 11px Archivo, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(t.dedo), (x + w / 2) * u, y1 + h - 4); ctx.textAlign = 'left'; ctx.font = '800 12px Archivo, system-ui, sans-serif' }
        if (nomes && h > 30 && w === 1) { ctx.fillStyle = '#000a'; ctx.font = '600 9px Archivo, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(NOTA_PT[t.n % 12], (x + w / 2) * u, y1 + 12); ctx.textAlign = 'left'; ctx.font = '800 12px Archivo, system-ui, sans-serif' }
      }
      raf = requestAnimationFrame(desenhar)
    }
    raf = requestAnimationFrame(desenhar)
    return () => { cancelAnimationFrame(raf); tema.disconnect() }
  }, [lo, hi, toques, eventos, nomes, pos, ini, fim, porCompasso])
  return <canvas ref={ref} className="tk-rolo" aria-label="Rolo das notas" />
}
