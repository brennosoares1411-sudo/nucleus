'use client'
// Planta 2D (vista de cima): a mesma planta do 3D. No iPhone é a vista padrão; no editor, dá para arrastar cômodos, móveis e aberturas.
import { useRef } from 'react'
import { encaixar, limites, pegada, type Planta } from '@/lib/planta'
import type { Alvo, Chao, Pin } from './planta3d'

const CHAO: Record<string, string> = { emdia: '#5dbb63', quase: '#f2c230', atrasada: '#e5533d' }
export type AlvoEd = { tipo: 'sala' | 'movel' | 'abertura'; id: string }
type Props = {
  planta: Planta; chao?: Chao; pins?: Pin[]; sel: Alvo | AlvoEd | null; tocar: (a: Alvo | AlvoEd | null) => void
  // Edição: arrastar muda a planta (já encaixado de 5 em 5 cm).
  mudar?: (p: Planta, fim?: boolean) => void
}

export function Planta2D({ planta, chao = {}, pins = [], sel, tocar, mudar }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const arrasto = useRef<{ alvo: AlvoEd; modo: 'mover' | 'esticar'; dx: number; dy: number; mexeu: boolean } | null>(null)
  const { x0, y0, x1, y1 } = limites(planta), m = .5
  const ponto = (e: React.PointerEvent) => {
    const p = svg.current!.createSVGPoint(); p.x = e.clientX; p.y = e.clientY
    const r = p.matrixTransform(svg.current!.getScreenCTM()!.inverse()); return { x: r.x, y: r.y }
  }
  const comecar = (e: React.PointerEvent, alvo: AlvoEd, modo: 'mover' | 'esticar' = 'mover') => {
    e.stopPropagation()
    if (!mudar) return tocar(alvo)
    const p = ponto(e)
    const o = alvo.tipo === 'sala' ? planta.salas.find(s => s.id === alvo.id)! : alvo.tipo === 'movel' ? planta.moveis.find(x => x.id === alvo.id)! : planta.aberturas.find(x => x.id === alvo.id)!
    const ref = modo === 'esticar' && alvo.tipo === 'sala' ? { x: (o as Planta['salas'][0]).x + (o as Planta['salas'][0]).w, y: (o as Planta['salas'][0]).y + (o as Planta['salas'][0]).h } : { x: o.x, y: o.y }
    arrasto.current = { alvo, modo, dx: p.x - ref.x, dy: p.y - ref.y, mexeu: false }
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    tocar(alvo)
  }
  const mover = (e: React.PointerEvent) => {
    const a = arrasto.current; if (!a || !mudar) return
    const p = ponto(e), x = Math.max(0, encaixar(p.x - a.dx)), y = Math.max(0, encaixar(p.y - a.dy))
    a.mexeu = true
    if (a.alvo.tipo === 'sala') mudar({ ...planta, salas: planta.salas.map(s => s.id !== a.alvo.id ? s : a.modo === 'esticar' ? { ...s, w: Math.max(.5, encaixar(x - s.x)), h: Math.max(.5, encaixar(y - s.y)) } : { ...s, x, y }) })
    else if (a.alvo.tipo === 'movel') mudar({ ...planta, moveis: planta.moveis.map(o => o.id === a.alvo.id ? { ...o, x, y } : o) })
    else mudar({ ...planta, aberturas: planta.aberturas.map(o => o.id === a.alvo.id ? { ...o, x, y } : o) })
  }
  const soltar = () => { if (arrasto.current?.mexeu && mudar) mudar(planta, true); arrasto.current = null }
  const eSel = (tipo: string, id: string) => sel?.tipo === tipo && sel.id === id

  return (
    <svg ref={svg} className={`p2d${mudar ? ' editando' : ''}`} viewBox={`${x0 - m} ${y0 - m} ${x1 - x0 + m * 2} ${y1 - y0 + m * 2}`} preserveAspectRatio="xMidYMid meet"
      onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onPointerDown={() => tocar(null)}>
      {planta.salas.map(s => {
        const est = chao[s.id]
        return <g key={s.id} className={`p2d-sala${eSel('sala', s.id) ? ' sel' : ''}`} onPointerDown={e => comecar(e, { tipo: 'sala', id: s.id })}>
          <rect x={s.x} y={s.y} width={s.w} height={s.h} fill={s.piso} />
          {est && <rect x={s.x + .06} y={s.y + .06} width={s.w - .12} height={s.h - .12} fill={CHAO[est]} opacity={.35} />}
          <rect x={s.x + .04} y={s.y + .04} width={s.w - .08} height={s.h - .08} fill="none" stroke={s.parede} strokeWidth={s.externo ? .05 : .08} strokeDasharray={s.externo ? '.12 .08' : undefined} />
          {eSel('sala', s.id) && <rect x={s.x + .04} y={s.y + .04} width={s.w - .08} height={s.h - .08} fill="#ffb020" fillOpacity={.22} stroke="#ffb020" strokeWidth={.07} />}
          {mudar && eSel('sala', s.id) && <circle cx={s.x + s.w} cy={s.y + s.h} r={.14} className="p2d-alca" onPointerDown={e => comecar(e, { tipo: 'sala', id: s.id }, 'esticar')} />}
        </g>
      })}
      {planta.aberturas.map(a => {
        const h = a.rot % 180 === 0, x0 = h ? a.x - a.w / 2 : a.x, x1 = h ? a.x + a.w / 2 : a.x, ya = h ? a.y : a.y - a.w / 2, yb = h ? a.y : a.y + a.w / 2
        return <g key={a.id} className={`p2d-ab ${a.tipo}${eSel('abertura', a.id) ? ' sel' : ''}`} onPointerDown={e => comecar(e, { tipo: 'abertura', id: a.id })}>
          <line x1={x0} y1={ya} x2={x1} y2={yb} className="vao" />
          <line x1={x0} y1={ya} x2={x1} y2={yb} className="traco" />
          {a.tipo === 'porta' && <path d={h ? `M${x0} ${a.y} A${a.w} ${a.w} 0 0 1 ${x1} ${a.y + a.w}` : `M${a.x} ${ya} A${a.w} ${a.w} 0 0 0 ${a.x + a.w} ${yb}`} className="arco" />}
        </g>
      })}
      {planta.moveis.map(o => {
        const { w, d } = pegada(o)
        return <g key={o.id} className={`p2d-movel${eSel('movel', o.id) ? ' sel' : ''}${o.desejo_id ? ' desejo' : ''}`} onPointerDown={e => comecar(e, { tipo: 'movel', id: o.id })}
          transform={`translate(${o.x} ${o.y}) rotate(${o.rot})`}>
          <rect x={-o.w / 2} y={-o.d / 2} width={o.w} height={o.d} rx={.04} fill={o.tipo === 'tapete' ? o.cor : o.cor} opacity={o.tipo === 'tapete' ? .55 : 1} />
          {o.tipo !== 'tapete' && <line x1={-o.w / 2 + .05} y1={o.d / 2 - .03} x2={o.w / 2 - .05} y2={o.d / 2 - .03} className="frente" />}
          {Math.min(w, d) > .3 && Math.max(w, d) > .55 && o.tipo !== 'tapete' &&
            <text transform={`rotate(${-o.rot})`} textAnchor="middle" dominantBaseline="middle" className="p2d-mov-nome">{o.nome.length > 14 ? `${o.nome.slice(0, 13)}…` : o.nome}</text>}
        </g>
      })}
      {planta.salas.map(s => <text key={s.id} x={s.x + s.w / 2} y={s.y + s.h - .18} textAnchor="middle" className="p2d-nome">{s.nome}</text>)}
      {pins.map(p => <g key={p.id} className="p2d-pin" onPointerDown={e => { e.stopPropagation(); tocar({ tipo: 'pin', id: p.id }) }}>
        <circle cx={p.x} cy={p.y - .18} r={.17} fill={p.cor} /><text x={p.x} y={p.y - .18} textAnchor="middle" dominantBaseline="central">{p.n}</text></g>)}
    </svg>
  )
}
