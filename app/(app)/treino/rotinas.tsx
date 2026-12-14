'use client'
// Rotinas: o plano (dias da semana, qual rotina é A, B e C, horário na Agenda), os aparelhos da academia
// e as rotinas do Hevy, editáveis aqui. "Salvar no Hevy" grava lá (o Hevy é a fonte da verdade).
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, Minus, Plus, Repeat, Trash2 } from 'lucide-react'
import { APARELHOS, DIAS_CURTOS, LETRAS, inventarioDe, letraDoTitulo, planoEfetivo, type ExRot, type ModeloEx, type PlanoTreino, type PrefTreinoPlano, type Rotina, type SerieRot } from '@/lib/treino-plano'
import type { DadosTreino } from '@/lib/treino-dados'
import { Dialogo, useRodar } from '../mundo-comum'
import { salvarAparelhos, salvarPlano, salvarRotina } from './acoes'
import { DialogoTrocar } from './trocar'
import { CriarAbc, feitosDe, resumoSeries } from './hoje'

const hhmm = (m: number | null) => m == null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const TIPOS: Record<string, string> = { normal: 'Normal', warmup: 'Aquec.', dropset: 'Drop', failure: 'Falha' }

type Props = { rotinas: Rotina[]; pref: PrefTreinoPlano; dados: DadosTreino | null; catalogo: ModeloEx[]; irNovo: () => void }

export function Rotinas({ rotinas, pref, dados, catalogo, irNovo }: Props) {
  const { rodar, ocupado } = useRodar()
  const efetivo = useMemo(() => planoEfetivo(pref, rotinas), [pref, rotinas])
  const [plano, setPlano] = useState<PlanoTreino>({ dias: efetivo.dias, letras: efetivo.letras, hora: efetivo.hora })
  const [aparelhos, setAparelhos] = useState<string[]>(pref.aparelhos ?? APARELHOS.map(a => a.key))
  const [editando, setEditando] = useState<Rotina | null>(null)
  const letraDe = (id: string) => LETRAS.find(l => plano.letras[l] === id)
  const pastas = [...new Set(rotinas.map(r => r.pasta ?? 'Sem pasta'))]

  return (
    <div className="mu-duas">
      <div className="mu-pilha">
        {pastas.map(p => <div key={p} className="mu-bloco"><div className="mu-rot">{p}<small>{rotinas.filter(r => (r.pasta ?? 'Sem pasta') === p).length} rotinas</small></div>
          {rotinas.filter(r => (r.pasta ?? 'Sem pasta') === p).map(r => <button key={r.id} className="mu-linha tr-rot" onClick={() => setEditando(r)}>
            {letraDe(r.id) ? <span className="tr-letra">{letraDe(r.id)}</span> : <span className="tr-letra vazia">·</span>}
            <span className="meio"><b>{r.titulo}</b><small>{r.exercicios.length} exercícios · {r.exercicios.reduce((t, e) => t + e.series.filter(s => s.tipo !== 'warmup').length, 0)} séries · {r.exercicios.slice(0, 3).map(e => e.nome.replace(/\s*\(.*\)$/, '')).join(', ')}{r.exercicios.length > 3 ? '…' : ''}</small></span>
          </button>)}</div>)}
        {!rotinas.length && <CriarAbc irNovo={irNovo} irRotinas={() => {}} temRotinas={false} />}
      </div>

      <div className="mu-pilha">
        <div className="mu-bloco">
          <div className="mu-rot">Plano ABC<small>gira nos dias escolhidos e continua do último treino</small></div>
          <div className="tr-diassel">{DIAS_CURTOS.map((d, i) => <button key={d} aria-pressed={plano.dias.includes(i)} onClick={() => setPlano(p => ({ ...p, dias: p.dias.includes(i) ? p.dias.filter(x => x !== i) : [...p.dias, i].sort() }))}>{d}</button>)}</div>
          {LETRAS.map(l => <label key={l} className="tr-campo"><span className="tr-letra">{l}</span>
            <select value={plano.letras[l] ?? ''} onChange={e => setPlano(p => ({ ...p, letras: { ...p.letras, [l]: e.target.value || undefined } }))}>
              <option value="">Nenhuma</option>{rotinas.map(r => <option key={r.id} value={r.id}>{r.titulo}{r.pasta ? ` (${r.pasta})` : ''}{letraDoTitulo(r.titulo) === l ? ' ✓' : ''}</option>)}</select></label>)}
          <label className="tr-campo"><span>Horário na Agenda</span><input type="time" value={hhmm(plano.hora)} onChange={e => { const [h, m] = e.target.value.split(':').map(Number); setPlano(p => ({ ...p, hora: e.target.value ? h * 60 + m : null })) }} /></label>
          <p className="mu-suave">Sem horário, o treino aparece na Agenda como dia todo.</p>
          <button className="botao" disabled={ocupado || !plano.dias.length} onClick={() => rodar(() => salvarPlano(plano), 'Plano salvo')}>Salvar plano</button>
          <button className="botao secundario" onClick={irNovo}>Montar ABC novo com IA</button>
        </div>
        <div className="mu-bloco">
          <div className="mu-rot">Aparelhos da academia<small>{aparelhos.length} de {APARELHOS.length} · usados nos substitutos e no 3D</small></div>
          <div className="mu-filtros">{APARELHOS.map(a => <button key={a.key} className="mu-filtro" aria-pressed={aparelhos.includes(a.key)} onClick={() => setAparelhos(x => x.includes(a.key) ? x.filter(k => k !== a.key) : [...x, a.key])}>{a.nome}</button>)}</div>
          <button className="botao secundario" style={{ marginTop: 10 }} disabled={ocupado} onClick={() => rodar(() => salvarAparelhos(aparelhos), 'Aparelhos salvos')}>Salvar aparelhos</button>
        </div>
      </div>

      {editando && <EditorRotina rotina={editando} catalogo={catalogo} dados={dados} pref={{ ...pref, aparelhos }} fechar={() => setEditando(null)} />}
    </div>
  )
}

function EditorRotina({ rotina, catalogo, dados, pref, fechar }: { rotina: Rotina; catalogo: ModeloEx[]; dados: DadosTreino | null; pref: PrefTreinoPlano; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [titulo, setTitulo] = useState(rotina.titulo)
  const [exs, setExs] = useState<ExRot[]>(rotina.exercicios)
  const [trocar, setTrocar] = useState<number | 'novo' | null>(null)
  const feitos = useMemo(() => feitosDe(dados), [dados])
  const inventario = useMemo(() => inventarioDe(pref), [pref])
  const mexer = (i: number, f: (e: ExRot) => ExRot) => setExs(x => x.map((e, k) => k === i ? f(e) : e))
  const serie = (i: number, j: number, k: keyof SerieRot, v: string) => mexer(i, e => ({ ...e, series: e.series.map((s, n) => n !== j ? s : k === 'tipo' ? { ...s, tipo: v } : { ...s, [k]: v === '' ? null : Number(v.replace(',', '.')), ...(k === 'reps' ? { reps_min: null, reps_max: null } : {}) }) }))
  const mover = (i: number, d: number) => setExs(x => { const y = [...x], [e] = y.splice(i, 1); y.splice(Math.max(0, Math.min(y.length, i + d)), 0, e); return y })
  const modelo = (e: ExRot): ModeloEx => catalogo.find(m => m.template_id === e.template_id) ?? { template_id: e.template_id, nome: e.nome, musculo: null }
  const novoEx = (m: ModeloEx, base?: ExRot): ExRot => ({ template_id: m.template_id, nome: m.nome, descanso_s: base?.descanso_s ?? 90, nota: null, superset: null, series: base?.series.map(s => ({ ...s, peso_kg: null })) ?? [1, 2, 3].map(() => ({ tipo: 'normal', peso_kg: null, reps: 10 })) })

  return (
    <Dialogo titulo="Editar rotina" fechar={fechar}>
      <input className="nl-grande" value={titulo} onChange={e => setTitulo(e.target.value)} aria-label="Nome da rotina" />
      {exs.map((e, i) => (
        <div key={`${e.template_id}${i}`} className="mu-bloco tr-ed">
          <div className="tr-ed-topo">
            <b>{i + 1}. {e.nome}</b>
            <span className="tr-ed-acoes">
              <button aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}><ArrowUp size={15} /></button>
              <button aria-label="Descer" disabled={i === exs.length - 1} onClick={() => mover(i, 1)}><ArrowDown size={15} /></button>
              <button aria-label="Trocar exercício" onClick={() => setTrocar(i)}><Repeat size={15} /></button>
              <button aria-label="Tirar exercício" onClick={() => setExs(x => x.filter((_, k) => k !== i))}><Trash2 size={15} /></button>
            </span>
          </div>
          <small className="mu-suave">{resumoSeries(e)}</small>
          <div className="tr-series">
            <span>Tipo</span><span>kg</span><span>Reps</span><span />
            {e.series.map((s, j) => <div key={j} className="tr-serie">
              <select value={s.tipo} onChange={x => serie(i, j, 'tipo', x.target.value)}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <input inputMode="decimal" value={s.peso_kg ?? ''} placeholder="—" onChange={x => serie(i, j, 'peso_kg', x.target.value)} aria-label="Peso" />
              <input inputMode="numeric" value={s.reps_min != null && s.reps_max != null && s.reps_min !== s.reps_max ? `${s.reps_min}-${s.reps_max}` : s.reps ?? ''} placeholder="—"
                onChange={x => { const m = x.target.value.match(/^(\d+)\s*[-–]\s*(\d+)$/); if (m) mexer(i, ex => ({ ...ex, series: ex.series.map((y, n) => n === j ? { ...y, reps: Number(m[2]), reps_min: Number(m[1]), reps_max: Number(m[2]) } : y) })); else serie(i, j, 'reps', x.target.value.replace(/\D/g, '')) }} aria-label="Repetições (ou faixa, ex.: 8-10)" />
              <button aria-label="Tirar série" disabled={e.series.length <= 1} onClick={() => mexer(i, ex => ({ ...ex, series: ex.series.filter((_, n) => n !== j) }))}><Minus size={14} /></button>
            </div>)}
          </div>
          <div className="tr-ed-pe">
            <button className="mu-filtro" onClick={() => mexer(i, ex => ({ ...ex, series: [...ex.series, { ...(ex.series.at(-1) ?? { tipo: 'normal', peso_kg: null, reps: 10 }), tipo: 'normal' }] }))}><Plus size={13} /> série</button>
            <label>Descanso <input inputMode="numeric" value={e.descanso_s ?? ''} onChange={x => mexer(i, ex => ({ ...ex, descanso_s: x.target.value ? Number(x.target.value.replace(/\D/g, '')) : null }))} /> s</label>
          </div>
        </div>
      ))}
      <button className="add-l" onClick={() => setTrocar('novo')}><Plus size={16} />Adicionar exercício</button>
      <div className="dlg-rodape"><button className="botao" disabled={ocupado || !exs.length} onClick={() => rodar(() => salvarRotina(rotina.id, { titulo, exercicios: exs }), 'Rotina salva no Hevy', fechar)}>{ocupado ? 'Salvando…' : 'Salvar no Hevy'}</button></div>

      {trocar !== null && <DialogoTrocar alvo={trocar === 'novo' ? null : modelo(exs[trocar])} livre catalogo={catalogo} feitos={feitos} inventario={inventario}
        titulo={trocar === 'novo' ? 'Adicionar exercício' : 'Trocar na rotina'} fechar={() => setTrocar(null)}
        escolher={m => trocar === 'novo' ? setExs(x => [...x, novoEx(m)]) : mexer(trocar, e => novoEx(m, e))} />}
    </Dialogo>
  )
}

