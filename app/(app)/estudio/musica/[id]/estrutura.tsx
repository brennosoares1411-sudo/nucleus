'use client'
// Estúdio · a faixa da estrutura: blocos com largura pelo tempo, altura pela energia e cor pelo tipo.
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Repeat, Trash2, X } from 'lucide-react'
import { Campo, useRodar } from '../../../mundo-comum'
import { duracaoBloco, relogio, TIPOS_BLOCO, TONS, type TipoBloco } from '@/lib/estudio'
import type { Bloco } from '../../dados'
import { apagarBloco, estruturaPadrao, novoBloco, ordenarBlocos, salvarBloco } from '../../acoes-letra'

const NOVOS: TipoBloco[] = ['intro', 'verso', 'pre', 'refrao', 'ponte', 'hook', 'drop', 'instr', 'outro']
export const corDoTipo = (t: string) => (TIPOS_BLOCO[t as TipoBloco] ?? TIPOS_BLOCO.livre)[1]

export function Estrutura({ musicaId, bpm, blocos, sel, escolher }: { musicaId: string; bpm: number | null; blocos: Bloco[]; sel: string | null; escolher: (id: string | null) => void }) {
  const { rodar, ocupado } = useRodar()
  const [menu, setMenu] = useState(false)
  const total = blocos.reduce((s, b) => s + (duracaoBloco(b, bpm) ?? 0), 0)
  const compassos = blocos.reduce((s, b) => s + b.compassos, 0)
  const aberto = blocos.find(b => b.id === sel) ?? null

  if (!blocos.length) return (
    <div className="estr-vazia">
      <span>Sem estrutura ainda.</span>
      <button className="botao" disabled={ocupado} onClick={() => rodar(() => estruturaPadrao(musicaId), 'Estrutura criada: verso, refrão, verso, refrão, ponte, refrão.')}>Começar com verso, refrão e ponte</button>
      <span className="est-dica" style={{ margin: 0 }}>ou um bloco de cada vez:</span>
      <div className="estr-tipos">{NOVOS.map(t => <button key={t} className="mu-chip" style={{ '--bc': corDoTipo(t) } as React.CSSProperties} disabled={ocupado} onClick={() => rodar(() => novoBloco(musicaId, t))}><i />{TIPOS_BLOCO[t][0]}</button>)}</div>
    </div>
  )

  return (
    <div className="estr">
      <div className="estr-cab">
        <span className="est-rot">Estrutura · {compassos} compassos{total ? ` · ${relogio(total)}` : bpm ? '' : ' · sem BPM, sem duração'}</span>
        <button className="btn-mes texto" onClick={() => setMenu(!menu)} aria-expanded={menu}><Plus size={15} /> Bloco</button>
      </div>
      {menu && <div className="estr-tipos">{NOVOS.map(t => (
        <button key={t} className="mu-chip" style={{ '--bc': corDoTipo(t) } as React.CSSProperties} disabled={ocupado}
          onClick={() => rodar(async () => { const r = await novoBloco(musicaId, t); if (r.id) { escolher(r.id); setMenu(false) } return r })}><i />{TIPOS_BLOCO[t][0]}</button>
      ))}</div>}
      <div className="estr-faixa" role="list">
        {blocos.map(b => {
          const dur = duracaoBloco(b, bpm)
          return (
            <button key={b.id} role="listitem" className={`estr-b${sel === b.id ? ' sel' : ''}${b.repete_de ? ' rep' : ''}`} onClick={() => escolher(sel === b.id ? null : b.id)}
              style={{ '--bc': corDoTipo(b.tipo), '--en': b.energia, flexGrow: b.compassos * b.batidas } as React.CSSProperties}
              title={`${b.nome} · ${b.compassos} compassos · energia ${b.energia}${dur ? ` · ${relogio(dur)}` : ''}`}>
              <span className="barra" />
              <b>{b.repete_de && <Repeat size={11} strokeWidth={3} />}{b.nome}</b>
              <small>{b.compassos}c{dur ? ` · ${relogio(dur)}` : ''}</small>
            </button>
          )
        })}
      </div>
      {aberto && <EditarBloco key={aberto.id} b={aberto} blocos={blocos} musicaId={musicaId} fechar={() => escolher(null)} />}
    </div>
  )
}

function EditarBloco({ b, blocos, musicaId, fechar }: { b: Bloco; blocos: Bloco[]; musicaId: string; fechar: () => void }) {
  const { rodar, ocupado } = useRodar()
  const [d, setD] = useState({ tipo: b.tipo as string, nome: b.nome, compassos: b.compassos, batidas: b.batidas, energia: b.energia, repete_de: b.repete_de ?? '', tom: b.tom ?? '', bpm: b.bpm != null ? String(b.bpm) : '' })
  const repetidoPorOutros = blocos.some(x => x.repete_de === b.id)
  const originais = blocos.filter(x => x.id !== b.id && !x.repete_de)
  const i = blocos.findIndex(x => x.id === b.id)
  const mover = (dir: number) => {
    const ids = blocos.map(x => x.id); [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]]
    rodar(() => ordenarBlocos(musicaId, ids))
  }
  const excluir = () => confirm(`Tirar "${b.nome}" da estrutura?${repetidoPorOutros ? ' Os blocos que repetem este ficam com uma cópia da letra.' : ''}`) && rodar(() => apagarBloco(b.id), 'Bloco tirado.', fechar)

  return (
    <form className="estr-ed" onSubmit={e => { e.preventDefault(); rodar(() => salvarBloco({ ...d, id: b.id, musica_id: musicaId, repete_de: d.repete_de || null }), 'Bloco salvo.') }}>
      <div className="estr-ed-cab">
        <b>{b.nome}</b>
        <span className="est-bts">
          <button type="button" className="btn-mes" onClick={() => mover(-1)} disabled={ocupado || i === 0} aria-label="Mover para a esquerda"><ChevronLeft size={16} /></button>
          <button type="button" className="btn-mes" onClick={() => mover(1)} disabled={ocupado || i === blocos.length - 1} aria-label="Mover para a direita"><ChevronRight size={16} /></button>
          <button type="button" className="btn-mes" onClick={excluir} disabled={ocupado} aria-label="Tirar o bloco"><Trash2 size={15} /></button>
          <button type="button" className="btn-mes" onClick={fechar} aria-label="Fechar"><X size={16} /></button>
        </span>
      </div>
      <div className="estr-ed-campos">
        <Campo nome="Tipo"><select value={d.tipo} onChange={e => setD({ ...d, tipo: e.target.value })}>{Object.entries(TIPOS_BLOCO).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
        <Campo nome="Nome"><input value={d.nome} onChange={e => setD({ ...d, nome: e.target.value })} maxLength={60} required /></Campo>
        <Campo nome="Compassos"><input type="number" min={1} max={256} value={d.compassos} onChange={e => setD({ ...d, compassos: Number(e.target.value) })} /></Campo>
        <Campo nome="Tempos por compasso"><select value={d.batidas} onChange={e => setD({ ...d, batidas: Number(e.target.value) })}>{[2, 3, 4, 5, 6, 7, 12].map(n => <option key={n} value={n}>{n}</option>)}</select></Campo>
      </div>
      <div className="mu-campo"><span>Energia</span>
        <div className="estr-energia" role="radiogroup" aria-label="Energia">{[1, 2, 3, 4, 5].map(n => (
          <button key={n} type="button" role="radio" aria-checked={d.energia === n} onClick={() => setD({ ...d, energia: n })}><i style={{ height: 6 + n * 5 }} />{n}</button>
        ))}</div>
      </div>
      <div className="estr-ed-campos c3">
        <Campo nome="Repete a letra de">
          <select value={d.repete_de} onChange={e => setD({ ...d, repete_de: e.target.value })} disabled={repetidoPorOutros}>
            <option value="">Não repete (letra própria)</option>
            {originais.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </Campo>
        <Campo nome="Tom só neste bloco"><select value={d.tom} onChange={e => setD({ ...d, tom: e.target.value })}><option value="">O da música</option>{TONS.map(t => <option key={t} value={t}>{t}</option>)}</select></Campo>
        <Campo nome="BPM só neste bloco"><input value={d.bpm} onChange={e => setD({ ...d, bpm: e.target.value })} inputMode="decimal" placeholder="o da música" /></Campo>
      </div>
      {repetidoPorOutros && <p className="est-dica">Outros blocos repetem este, então ele não pode repetir outro.</p>}
      <div className="est-bts" style={{ marginTop: 12 }}><button className="botao" disabled={ocupado}>Salvar bloco</button></div>
    </form>
  )
}
