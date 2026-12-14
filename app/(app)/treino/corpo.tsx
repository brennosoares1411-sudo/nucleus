'use client'
// Semana, parte 2: meta de séries por músculo (com aviso do que falta) e o peso corporal.
import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { NOME_ZONA, ZONAS, type Zona } from '@/lib/treino'
import { METAS_PADRAO, avisosMetas } from '@/lib/treino-plano'
import { dm, useRodar } from '../mundo-comum'
import { apagarPeso, registrarPeso, salvarMetas } from './acoes'

export function Metas({ zonas, metas, atual }: { zonas: Record<Zona, number>; metas: Partial<Record<Zona, number>>; atual: boolean }) {
  const { rodar, ocupado } = useRodar()
  const [editar, setEditar] = useState(false)
  const [m, setM] = useState<Record<Zona, number>>({ ...METAS_PADRAO, ...metas })
  const avisos = avisosMetas(zonas, m)
  return (
    <div className="mu-bloco">
      <div className="mu-rot">Meta de séries por músculo<small>{editar ? 'séries de trabalho por semana' : <button className="tr-link" onClick={() => setEditar(true)}><Pencil size={12} /> editar</button>}</small></div>
      {atual && avisos.length > 0 && !editar && <p className="tr-aviso">Faltam {avisos.slice(0, 4).map(a => `${a.falta} de ${NOME_ZONA[a.zona].toLowerCase()}`).join(', ')}{avisos.length > 4 ? '…' : ''} para fechar a semana.</p>}
      {atual && !avisos.length && !editar && <p className="tr-aviso ok">Todas as metas da semana batidas.</p>}
      <div className="tr-metas">{ZONAS.map(z => {
        const feito = zonas[z] ?? 0, meta = m[z], pct = meta ? Math.min(1, feito / meta) : 0
        return <div key={z} className={meta && feito >= meta ? 'ok' : ''}>
          <span>{NOME_ZONA[z]}</span>
          {editar ? <input inputMode="numeric" value={meta} onChange={e => setM(x => ({ ...x, [z]: Number(e.target.value.replace(/\D/g, '')) || 0 }))} aria-label={`Meta de ${NOME_ZONA[z]}`} />
            : <b>{feito}<small>/{meta}</small></b>}
          <i><em style={{ width: `${pct * 100}%` }} /></i>
        </div>
      })}</div>
      {editar && <div className="tr-ed-pe"><button className="botao" disabled={ocupado} onClick={() => rodar(() => salvarMetas(m), 'Metas salvas', () => setEditar(false))}>Salvar metas</button><button className="botao secundario" onClick={() => setEditar(false)}>Cancelar</button></div>}
    </div>
  )
}

export function Peso({ pesos, hoje }: { pesos: { id: string; data: string; kg: number }[]; hoje: string }) {
  const { rodar, ocupado } = useRodar()
  const [kg, setKg] = useState(''), [data, setData] = useState(hoje)
  const ult = pesos.at(-1), ant = pesos.at(-2)
  const pts = pesos.slice(-30), W = 520, H = 140
  const max = Math.max(...pts.map(p => p.kg)), min = Math.min(...pts.map(p => p.kg)), esp = Math.max(1, max - min)
  const xy = pts.map((p, i) => [16 + i * (W - 32) / Math.max(1, pts.length - 1), H - 18 - (p.kg - min) / esp * (H - 40)])
  return (
    <div className="mu-bloco">
      <div className="mu-rot">Peso<small>{ult ? `último: ${dm(ult.data)}` : 'nenhum registro'}</small></div>
      {ult && <div className="tr-peso"><b>{ult.kg.toLocaleString('pt-BR')}<small> kg</small></b>{ant && <span className={ult.kg > ant.kg ? 'sobe' : ult.kg < ant.kg ? 'desce' : ''}>{ult.kg > ant.kg ? '+' : ''}{(Math.round((ult.kg - ant.kg) * 10) / 10).toLocaleString('pt-BR')} kg desde {dm(ant.data)}</span>}</div>}
      {pts.length > 1 && <svg className="tr-graf" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolução do peso">
        <path d={xy.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('')} fill="none" stroke="var(--cor)" strokeWidth="3" strokeLinejoin="round" />
        {xy.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === xy.length - 1 ? 6 : 3} fill="var(--cor)" />)}
        <text x="16" y={H - 2} fontSize="11" fill="var(--suave)">{dm(pts[0].data)}</text><text x={W - 16} y={H - 2} fontSize="11" fill="var(--suave)" textAnchor="end">{dm(pts.at(-1)!.data)}</text></svg>}
      <form className="tr-peso-form" onSubmit={e => { e.preventDefault(); rodar(() => registrarPeso(data, Number(kg.replace(',', '.'))), 'Peso anotado', () => setKg('')) }}>
        <input inputMode="decimal" placeholder="kg" value={kg} onChange={e => setKg(e.target.value)} aria-label="Peso em kg" />
        <input type="date" value={data} max={hoje} onChange={e => setData(e.target.value)} aria-label="Dia" />
        <button className="botao" disabled={ocupado || !kg}>Anotar</button>
      </form>
      {pesos.length > 0 && <details className="tr-pesos"><summary>Registros ({pesos.length})</summary>
        {[...pesos].reverse().slice(0, 20).map(p => <div key={p.id} className="mu-linha"><span className="meio"><b>{p.kg.toLocaleString('pt-BR')} kg</b><small>{dm(p.data)}</small></span>
          <button className="btn-ic" aria-label="Apagar" onClick={() => rodar(() => apagarPeso(p.id), 'Apagado')}><Trash2 size={15} /></button></div>)}</details>}
    </div>
  )
}
