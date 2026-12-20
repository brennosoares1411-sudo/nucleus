'use client'
// Planta viva da Casa: 3D no PC, 2D no iPhone (com botão para o 3D). Chão pintado pelas rotinas, alfinete onde há pendência.
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { Box, Pencil, Square } from 'lucide-react'
import { frescor } from '@/lib/casa'
import type { Planta } from '@/lib/planta'
import { Planta2D, type AlvoEd } from './planta2d'
import type { Alvo, Chao, Pin } from './planta3d'
import type { Comodo, Pendencia } from './dialogos'
import type { Rotina } from './tela'
import './planta.css'

const Planta3D = dynamic(() => import('./planta3d'), { ssr: false, loading: () => <div className="p3d carregando">Montando a casa em 3D…</div> })

/** Estado do chão de cada cômodo: a pior rotina dele manda (cômodos com o mesmo nome contam juntos). */
export function chaoDa(planta: Planta, comodos: Comodo[], rotinas: Rotina[], hoje: string): Chao {
  const nome = (id: string | null) => comodos.find(c => c.id === id)?.nome ?? null
  const chao: Chao = {}
  for (const s of planta.salas) {
    const n = nome(s.id) ?? s.nome
    const fr = rotinas.filter(r => r.comodo_id && (r.comodo_id === s.id || nome(r.comodo_id) === n)).map(r => frescor(r.cada, r.ultima, hoje).estado)
    chao[s.id] = fr.includes('atrasada') ? 'atrasada' : fr.includes('quase') ? 'quase' : fr.length ? 'emdia' : null
  }
  return chao
}

/** Alfinetes: um por móvel com pendência aberta; o resto fica no meio do cômodo. */
export function pinsDa(planta: Planta, comodos: Comodo[], pendencias: Pendencia[]): Pin[] {
  const grupos = new Map<string, { pin: Omit<Pin, 'n' | 'cor'>; ps: Pendencia[] }>()
  const nome = (id: string | null) => comodos.find(c => c.id === id)?.nome
  for (const p of pendencias) {
    if (p.status === 'feito') continue
    const m = p.movel ? planta.moveis.find(x => x.id === p.movel) : undefined
    const s = m ? null : planta.salas.find(x => x.id === p.comodo_id) ?? planta.salas.find(x => p.comodo_id && x.nome === nome(p.comodo_id))
    const pin = m ? { id: `m:${m.id}`, x: m.x, y: m.y, z: (m.z ?? 0) + m.h + .35 } : s ? { id: `s:${s.id}`, x: s.x + s.w / 2, y: s.y + s.h / 2, z: 1.55 } : null
    if (!pin) continue
    const g = grupos.get(pin.id) ?? { pin, ps: [] }; g.ps.push(p); grupos.set(pin.id, g)
  }
  return [...grupos.values()].map(({ pin, ps }) => ({ ...pin, n: ps.length, cor: ps.some(p => p.status === 'afazer') ? '#e5533d' : '#f2c230' }))
}

type Props = {
  planta: Planta; comodos: Comodo[]; rotinas: Rotina[]; pendencias: Pendencia[]; hoje: string
  selComodo: string | null; selMovel: string | null; escolher: (comodo: string | null, movel: string | null) => void; editar: () => void
}

export function PlantaCasa({ planta, comodos, rotinas, pendencias, hoje, selComodo, selMovel, escolher, editar }: Props) {
  // 3D por padrão no PC (mouse e tela larga); no iPhone começa na planta 2D.
  const [modo, setModo] = useState<'2d' | '3d' | null>(null)
  const [pc, setPc] = useState(false)
  // No PC a casa ocupa a altura da janela (é o fundo da página); no iPhone, planta 2D leve.
  const [alto, setAlto] = useState(620)
  useEffect(() => { const f = () => setAlto(Math.max(480, innerHeight - 150)); f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  useEffect(() => { const e = matchMedia('(min-width: 900px) and (pointer: fine)').matches; setPc(e); setModo(e ? '3d' : '2d') }, [])
  const chao = useMemo(() => chaoDa(planta, comodos, rotinas, hoje), [planta, comodos, rotinas, hoje])
  const pins = useMemo(() => pinsDa(planta, comodos, pendencias), [planta, comodos, pendencias])
  const sel = useMemo<Alvo | null>(() => selMovel ? { tipo: 'movel', id: selMovel } : selComodo ? { tipo: 'sala', id: planta.salas.find(s => s.id === selComodo)?.id ?? selComodo } : null, [selMovel, selComodo, planta])

  const tocar = (a: Alvo | AlvoEd | null) => {
    if (!a) return escolher(null, null)
    const movel = (id: string) => { const m = planta.moveis.find(x => x.id === id); if (!m) return; const s = planta.salas.filter(s => m.x >= s.x && m.x <= s.x + s.w && m.y >= s.y && m.y <= s.y + s.h).sort((a, b) => a.w * a.h - b.w * b.h)[0]; escolher(s?.id ?? null, selMovel === id ? null : id) }
    if (a.tipo === 'pin') return a.id.startsWith('m:') ? movel(a.id.slice(2)) : escolher(a.id.slice(2), null)
    if (a.tipo === 'movel') return movel(a.id)
    if (a.tipo === 'sala') return escolher(selComodo === a.id && !selMovel ? null : a.id, null)
  }

  return (
    <div className="papel pc-papel">
      <div className="pc-barra">
        <div className="segmentos pc-modo" role="group" aria-label="Vista">
          <button aria-pressed={modo === '2d'} onClick={() => setModo('2d')}><Square size={15} />2D</button>
          <button aria-pressed={modo === '3d'} onClick={() => setModo('3d')}><Box size={15} />3D</button>
        </div>
        <button className="pc-editar" onClick={editar}><Pencil size={15} />Editar planta</button>
      </div>
      {modo === '3d' && <Planta3D planta={planta} chao={chao} pins={pins} sel={sel} tocar={tocar} altura={pc ? alto : 300} />}
      {modo === '2d' && <Planta2D planta={planta} chao={chao} pins={pins} sel={sel} tocar={tocar} />}
      {!modo && <div className="p3d carregando" />}
      <div className="legenda pc-legenda">
        <span><i className="g" />rotinas em dia</span><span><i className="y" />vence logo</span><span><i className="r" />atrasada</span>
        <span><b className="pino" />pendência{modo === '3d' ? ' · arraste para girar' : ''}</span>
      </div>
    </div>
  )
}
