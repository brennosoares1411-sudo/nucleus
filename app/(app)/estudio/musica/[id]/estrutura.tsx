'use client'
// Estúdio · a faixa da estrutura: largura pelo tempo, barra pela energia, cor pelo tipo.
// Arrastar muda a ordem, × tira, tocar abre os ajustes (salvam na hora).
import { useEffect, useOptimistic, useRef, useState } from 'react'
import { Minus, Plus, Repeat, X } from 'lucide-react'
import { useRodar } from '../../../mundo-comum'
import { duracaoBloco, relogio, TIPOS_BLOCO, TONS, type TipoBloco } from '@/lib/estudio'
import type { Bloco } from '../../dados'
import { apagarBloco, novoBloco, ordenarBlocos, salvarBloco, type DadosBloco } from '../../acoes-letra'

const NOVOS: TipoBloco[] = ['intro', 'verso', 'pre', 'refrao', 'ponte', 'hook', 'drop', 'instr', 'outro']
export const corDoTipo = (t: string) => (TIPOS_BLOCO[t as TipoBloco] ?? TIPOS_BLOCO.livre)[1]

export function Estrutura({ musicaId, bpm, blocos }: { musicaId: string; bpm: number | null; blocos: Bloco[] }) {
  const { rodar, ocupado } = useRodar()
  const [menu, setMenu] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [ordem, reordenar] = useOptimistic(blocos.map(b => b.id), (_, nova: string[]) => nova)
  const [arrasto, setArrasto] = useState<{ id: string; x0: number; ativo: boolean; lista: string[] } | null>(null)
  const faixa = useRef<HTMLDivElement>(null)
  const ids = arrasto?.ativo ? arrasto.lista : ordem
  const lista = ids.map(id => blocos.find(b => b.id === id)).filter((b): b is Bloco => Boolean(b))
  const total = blocos.reduce((s, b) => s + (duracaoBloco(b, bpm) ?? 0), 0)
  const compassos = blocos.reduce((s, b) => s + b.compassos, 0)
  const aberto = blocos.find(b => b.id === sel) ?? null

  const tirar = (b: Bloco) => {
    const repetidores = blocos.filter(x => x.repete_de === b.id).length
    if (!confirm(`Tirar "${b.nome}"${b.letra.trim() ? ' com a letra dele' : ''}?${repetidores ? ' Os blocos que repetem este ficam com uma cópia da letra.' : ''} A letra de agora fica guardada nas Versões.`)) return
    if (sel === b.id) setSel(null)
    rodar(() => apagarBloco(b.id), `${b.nome} saiu.`)
  }

  // arrastar na horizontal: acima de 6 px vira arrasto; a posição sai do centro dos blocos
  const mover = (e: React.PointerEvent) => {
    if (!arrasto) return
    const ativo = arrasto.ativo || Math.abs(e.clientX - arrasto.x0) > 6
    if (!ativo) return
    const els = [...(faixa.current?.querySelectorAll<HTMLElement>('[data-b]') ?? [])]
    const sem = arrasto.lista.filter(id => id !== arrasto.id)
    const centros = els.filter(el => el.dataset.b !== arrasto.id).map(el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2 })
    const pos = centros.filter(c => c < e.clientX).length
    setArrasto({ ...arrasto, ativo: true, lista: [...sem.slice(0, pos), arrasto.id, ...sem.slice(pos)] })
  }
  const soltar = () => {
    if (!arrasto) return
    const { ativo, lista: nova, id } = arrasto
    setArrasto(null)
    if (!ativo) { setSel(sel === id ? null : id); return }
    if (nova.join() !== ordem.join()) rodar(async () => { reordenar(nova); return ordenarBlocos(musicaId, nova) })
  }

  return (
    <div className="estr">
      <div className="estr-cab">
        <span className="est-rot">{blocos.length ? `Estrutura · ${compassos} compassos${total ? ` · ${relogio(total)}` : ''}` : 'Estrutura'}</span>
        <button className="btn-mes texto" onClick={() => setMenu(!menu)} aria-expanded={menu}><Plus size={15} /> Bloco</button>
      </div>
      {menu && <div className="estr-tipos">{NOVOS.map(t => (
        <button key={t} className="mu-chip" style={{ '--bc': corDoTipo(t) } as React.CSSProperties} disabled={ocupado}
          onClick={() => rodar(async () => { const r = await novoBloco(musicaId, t); if (r.id) { setSel(r.id); setMenu(false) } return r })}><i />{TIPOS_BLOCO[t][0]}</button>
      ))}</div>}
      {!blocos.length
        ? <p className="est-dica" style={{ marginTop: 0 }}>Os blocos aparecem aqui quando você escreve “# Verso”, “# Refrão”… na letra, ou pelo “+ Bloco”.</p>
        : <div className="estr-faixa" ref={faixa} role="list" onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => setArrasto(null)}>
          {lista.map(b => {
            const dur = duracaoBloco(b, bpm)
            return (
              <div key={b.id} data-b={b.id} role="listitem" className={`estr-b${sel === b.id ? ' sel' : ''}${b.repete_de ? ' rep' : ''}${arrasto?.ativo && arrasto.id === b.id ? ' arr' : ''}`}
                style={{ '--bc': corDoTipo(b.tipo), '--en': b.energia, flexGrow: b.compassos * b.batidas } as React.CSSProperties}>
                <button className="estr-pega" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setArrasto({ id: b.id, x0: e.clientX, ativo: false, lista: ordem }) }}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(sel === b.id ? null : b.id) } }}
                  aria-label={`${b.nome}, ${b.compassos} compassos, energia ${b.energia}. Tocar ajusta, arrastar muda a ordem.`}>
                  <span className="barra" />
                  <b>{b.repete_de && <Repeat size={11} strokeWidth={3} />}{b.nome}</b>
                  <small>{b.compassos}c{dur ? ` · ${relogio(dur)}` : ''}</small>
                </button>
                <button className="estr-x" onClick={() => tirar(b)} aria-label={`Tirar ${b.nome}`} disabled={ocupado}><X size={12} strokeWidth={3} /></button>
              </div>
            )
          })}
        </div>}
      {aberto && <AjustarBloco key={aberto.id} b={aberto} blocos={blocos} musicaId={musicaId} fechar={() => setSel(null)} />}
    </div>
  )
}

/** Ajustes de um bloco: cada mudança salva na hora (o nome, ao sair do campo). */
function AjustarBloco({ b, blocos, musicaId, fechar }: { b: Bloco; blocos: Bloco[]; musicaId: string; fechar: () => void }) {
  const { rodar } = useRodar()
  const [d, setD] = useState({ tipo: b.tipo as string, nome: b.nome, compassos: b.compassos, batidas: b.batidas, energia: b.energia, repete_de: b.repete_de ?? '', tom: b.tom ?? '', bpm: b.bpm != null ? String(b.bpm) : '' })
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null)
  const repetidoPorOutros = blocos.some(x => x.repete_de === b.id)
  const originais = blocos.filter(x => x.id !== b.id && !x.repete_de)
  const salvar = (novo: typeof d, ja = true) => {
    setD(novo)
    if (espera.current) clearTimeout(espera.current)
    const ir = () => rodar(() => salvarBloco({ ...novo, id: b.id, musica_id: musicaId, repete_de: novo.repete_de || null } as DadosBloco))
    if (ja) ir(); else espera.current = setTimeout(ir, 500)
  }
  useEffect(() => () => { if (espera.current) clearTimeout(espera.current) }, [])

  return (
    <div className="estr-ed">
      <div className="estr-ed-cab">
        <input className="estr-nome" value={d.nome} maxLength={60} aria-label="Nome do bloco" onChange={e => setD({ ...d, nome: e.target.value })}
          onBlur={() => d.nome.trim() && d.nome !== b.nome && salvar(d)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
        <button className="btn-mes" onClick={fechar} aria-label="Fechar os ajustes"><X size={16} /></button>
      </div>
      <div className="estr-ajustes">
        <label className="aj"><span>Tipo</span>
          <select value={d.tipo} onChange={e => salvar({ ...d, tipo: e.target.value })}>{Object.entries(TIPOS_BLOCO).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <div className="aj"><span>Compassos</span>
          <div className="passo">
            <button onClick={() => salvar({ ...d, compassos: Math.max(1, d.compassos - (d.compassos > 4 ? 2 : 1)) }, false)} aria-label="Menos compassos"><Minus size={14} /></button>
            <b>{d.compassos}</b>
            <button onClick={() => salvar({ ...d, compassos: Math.min(256, d.compassos + (d.compassos >= 4 ? 2 : 1)) }, false)} aria-label="Mais compassos"><Plus size={14} /></button>
          </div></div>
        <div className="aj"><span>Energia</span>
          <div className="estr-energia" role="radiogroup" aria-label="Energia">{[1, 2, 3, 4, 5].map(n => (
            <button key={n} role="radio" aria-checked={d.energia === n} onClick={() => salvar({ ...d, energia: n })}><i style={{ height: 4 + n * 4 }} />{n}</button>
          ))}</div></div>
      </div>
      <details className="estr-mais">
        <summary>Mais: tempos por compasso, repetição, tom e BPM do bloco</summary>
        <div className="estr-ajustes">
          <label className="aj"><span>Tempos por compasso</span>
            <select value={d.batidas} onChange={e => salvar({ ...d, batidas: Number(e.target.value) })}>{[2, 3, 4, 5, 6, 7, 12].map(n => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="aj"><span>Repete a letra de</span>
            <select value={d.repete_de} disabled={repetidoPorOutros} onChange={e => salvar({ ...d, repete_de: e.target.value })}>
              <option value="">Não repete</option>{originais.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
          <label className="aj"><span>Tom do bloco</span>
            <select value={d.tom} onChange={e => salvar({ ...d, tom: e.target.value })}><option value="">O da música</option>{TONS.map(t => <option key={t} value={t}>{t}</option>)}</select></label>
          <label className="aj"><span>BPM do bloco</span>
            <input value={d.bpm} inputMode="decimal" placeholder="o da música" onChange={e => setD({ ...d, bpm: e.target.value })} onBlur={() => d.bpm !== (b.bpm != null ? String(b.bpm) : '') && salvar(d)} /></label>
        </div>
      </details>
    </div>
  )
}
