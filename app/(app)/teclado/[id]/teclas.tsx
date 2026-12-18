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

export function Teclas({ lo, hi, acesas, nomes, aoTocar, aoSoltar }: { lo: number; hi: number; acesas: Map<number, Acesa>; nomes: boolean; aoTocar: (n: number) => void; aoSoltar?: (n: number) => void }) {
  const g = geometria(lo, hi), H = 5.2
  const pretas: number[] = []
  for (let n = lo; n < hi; n++) if (!ehBranca(n)) pretas.push(n)
  const tecla = (n: number, branca: boolean) => {
    const [x, w] = g.x(n), a = acesas.get(n), h = branca ? H : H * 0.62
    return (
      <g key={n} className="tk-tecla" onPointerDown={e => { e.preventDefault(); aoTocar(n) }} onPointerUp={() => aoSoltar?.(n)} onPointerLeave={e => { if (e.buttons) aoSoltar?.(n) }}>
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

type PropsRolo = {
  lo: number; hi: number; toques: Toque[]; eventos: { e: Evento; nome: string }[]; nomes: boolean
  pos: React.RefObject<number>; ini: number; fim: number; porCompasso: number
  parado: boolean; aoMover: (k: number, batida: number) => void
}

/** Rolo vertical: a linha do "agora" fica embaixo, encostada no teclado. Lê as props a cada quadro (por ref),
 *  então arrastar uma troca não reinicia nada. Parado: arrastar a linha tracejada muda a troca; arrastar o resto anda no tempo. */
export function Rolo(props: PropsRolo) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pr = useRef(props)
  pr.current = props
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    const VIS = 7
    let raf = 0, arraste: { k: number } | null = null, pan: { y: number; p: number } | null = null
    const cores = () => { const cs = getComputedStyle(cv); return { linha: cs.getPropertyValue('--tk-linha').trim() || '#ddd', faixa: cs.getPropertyValue('--tk-faixa').trim() || '#0000000a', texto: cs.getPropertyValue('--tk-texto').trim() || '#666' } }
    let c = cores()
    const tema = new MutationObserver(() => { c = cores() })
    tema.observe(document.documentElement, { attributes: true })
    const F = (w: number, t: number) => `${w} ${t}px Archivo, system-ui, sans-serif`
    const desenhar = () => {
      const { lo, hi, toques, eventos, nomes, pos, ini, fim, porCompasso, parado } = pr.current
      const g = geometria(lo, hi)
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
      for (const { e, nome } of eventos) {
        if (e.b < p - 1 || e.b >= p + VIS || e.b < ini || e.b >= fim) continue
        ctx.font = F(800, 12); ctx.fillStyle = c.texto; ctx.fillText(nome, 6, y(e.b) - 4)
        if (parado && e.k > 0) { ctx.save(); ctx.strokeStyle = arraste?.k === e.k ? COR.d : c.texto; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, y(e.b)); ctx.lineTo(W, y(e.b)); ctx.stroke(); ctx.restore() }
      }
      ctx.textAlign = 'center'
      for (const t of toques) {
        if (t.b + t.d < p || t.b > p + VIS || t.b < ini || t.b >= fim) continue
        const [x, w] = g.x(t.n), y1 = y(Math.min(t.b + t.d, fim)), y0 = y(t.b), h = Math.max(4, y0 - y1 - 2), sk = Math.min(6, w * u * 0.2)
        ctx.fillStyle = COR[t.mao]
        ctx.beginPath(); ctx.moveTo(x * u + 1 + sk, y1); ctx.lineTo((x + w) * u - 1 + sk, y1); ctx.lineTo((x + w) * u - 1, y1 + h); ctx.lineTo(x * u + 1, y1 + h); ctx.closePath(); ctx.fill()
        if (t.dedo && h > 16) { ctx.fillStyle = '#000'; ctx.font = F(800, 11); ctx.fillText(String(t.dedo), (x + w / 2) * u, y1 + h - 4) }
        if (nomes && h > 30 && w === 1) { ctx.fillStyle = '#000a'; ctx.font = F(600, 9); ctx.fillText(NOTA_PT[t.n % 12], (x + w / 2) * u, y1 + 12) }
      }
      ctx.textAlign = 'left'
      raf = requestAnimationFrame(desenhar)
    }
    const batidaEm = (yy: number) => pr.current.pos.current + (cv.clientHeight - yy) / cv.clientHeight * VIS
    const yDe = (b: number) => cv.clientHeight - (b - pr.current.pos.current) / VIS * cv.clientHeight
    const linhaEm = (yy: number) => { const { eventos, ini, fim } = pr.current; return eventos.find(({ e }) => e.k > 0 && e.b >= ini && e.b < fim && Math.abs(yDe(e.b) - yy) < 12) }
    const desce = (ev: PointerEvent) => {
      if (!pr.current.parado) return
      const alvo = linhaEm(ev.offsetY)
      if (alvo) arraste = { k: alvo.e.k }; else pan = { y: ev.offsetY, p: pr.current.pos.current }
      cv.setPointerCapture(ev.pointerId)
    }
    const move = (ev: PointerEvent) => {
      const { parado, aoMover, pos, ini, fim } = pr.current
      if (arraste) aoMover(arraste.k, batidaEm(ev.offsetY))
      else if (pan) pos.current = Math.max(ini - 1, Math.min(fim - 1, pan.p + (ev.offsetY - pan.y) / cv.clientHeight * VIS))
      cv.style.cursor = !parado ? '' : arraste || linhaEm(ev.offsetY) ? 'ns-resize' : 'grab'
    }
    const sobe = () => { arraste = null; pan = null }
    cv.addEventListener('pointerdown', desce); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', sobe); cv.addEventListener('pointercancel', sobe)
    raf = requestAnimationFrame(desenhar)
    return () => { cancelAnimationFrame(raf); tema.disconnect(); cv.removeEventListener('pointerdown', desce); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', sobe); cv.removeEventListener('pointercancel', sobe) }
  }, [])
  return <canvas ref={ref} className="tk-rolo" aria-label="Rolo das notas" style={{ touchAction: props.parado ? 'none' : undefined }} />
}
