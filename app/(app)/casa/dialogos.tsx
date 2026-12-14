'use client'
// Diálogos de pendência e de item de mercado: abrem na Casa e no "+".
import { useState, useTransition } from 'react'
import { Trash2, X } from 'lucide-react'
import { corredorSugerido, interpretarItens } from '@/lib/casa'
import { adicionarAoMercado, apagarPendencia, salvarPendencia, type DadosPendencia } from './acoes'

export type Comodo = { id: string; nome: string; x: number; y: number; w: number; h: number; icone: string }
export type Pendencia = DadosPendencia & { id: string; feito_em: string | null }
export type MovelPend = { id: string; nome: string; sala: string | null }
export const STATUS = { afazer: 'A fazer', aguardando: 'Aguardando', feito: 'Feito' } as const

type Comum = { avisar: (t: string) => void; fechar: () => void; segmentos?: React.ReactNode }
const estilo = { '--cor': 'var(--casa)' } as React.CSSProperties

export function DialogoPendencia({ inicial, comodos, avisar, fechar, segmentos, comodoInicial, moveis = [], movelInicial }: Comum & { inicial?: Pendencia; comodos: Comodo[]; comodoInicial?: string | null; moveis?: MovelPend[]; movelInicial?: string | null }) {
  const m0 = moveis.find(m => m.id === movelInicial)
  const [p, setP] = useState<DadosPendencia>(inicial ?? { nome: '', comodo_id: m0?.sala ?? comodoInicial ?? null, status: 'afazer', prazo: null, quem: null, obs: null, movel: m0?.id ?? null })
  const nomeDe = (id: string | null) => comodos.find(c => c.id === id)?.nome
  const doComodo = moveis.filter(m => !p.comodo_id || nomeDe(m.sala) === nomeDe(p.comodo_id))
  const [ocupado, iniciar] = useTransition()
  const set = <K extends keyof DadosPendencia>(k: K, v: DadosPendencia[K]) => setP(x => ({ ...x, [k]: v }))
  const rodar = (f: () => Promise<{ erro?: string }>, msg: string) => iniciar(async () => { const r = await f(); if (r.erro) return avisar(r.erro); avisar(msg); fechar() })
  const linha = (rot: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rot}</span><span className="val">{filho}</span></label>
  return (
    <form className="item-form" style={estilo} onSubmit={e => { e.preventDefault(); rodar(() => salvarPendencia({ ...p, id: inicial?.id }), inicial ? 'Pendência salva' : `Pendência criada: ${p.nome}`) }}>
      <div className="dlg-topo">
        {segmentos ?? <span className="tipo-rotulo">Pendência</span>}
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button>
      </div>
      <input className="nl-grande" autoFocus={!inicial} placeholder="O que precisa?" value={p.nome} onChange={e => set('nome', e.target.value)} aria-label="O que precisa" />
      <div className="segmentos casa-seg">{(Object.keys(STATUS) as (keyof typeof STATUS)[]).map(s => (
        <button type="button" key={s} aria-pressed={p.status === s} onClick={() => set('status', s)}>{STATUS[s]}</button>))}</div>
      <div className="campos">
        {linha('Cômodo', <select value={p.comodo_id ?? ''} onChange={e => setP(x => ({ ...x, comodo_id: e.target.value || null, movel: null }))}>
          <option value="">Casa toda</option>{[...new Map(comodos.map(c => [c.nome, c])).values()].map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>)}
        {moveis.length > 0 && linha('Móvel', <select value={p.movel ?? ''} onChange={e => { const m = moveis.find(x => x.id === e.target.value); setP(x => ({ ...x, movel: m?.id ?? null, comodo_id: m?.sala ?? x.comodo_id })) }}>
          <option value="">Nenhum (o cômodo todo)</option>{doComodo.map(m => <option key={m.id} value={m.id}>{m.nome}{!p.comodo_id && nomeDe(m.sala) ? ` · ${nomeDe(m.sala)}` : ''}</option>)}</select>)}
        {linha('Prazo', <input type="date" value={p.prazo ?? ''} onChange={e => set('prazo', e.target.value || null)} />)}
        {linha('Quem resolve', <input value={p.quem ?? ''} onChange={e => set('quem', e.target.value)} placeholder="Ex.: Seu Carlos (encanador)" />)}
        {linha('Observação', <textarea rows={2} value={p.obs ?? ''} onChange={e => set('obs', e.target.value)} placeholder="Adicionar" />)}
      </div>
      <p className="dica" style={{ marginTop: 8 }}>Com prazo, aparece na Agenda (camada Casa) e no Início.</p>
      <div className="dlg-rodape">
        {inicial && <button type="button" className="botao secundario" disabled={ocupado} onClick={() => rodar(() => apagarPendencia(inicial.id), 'Pendência apagada')}><Trash2 size={17} />Apagar</button>}
        <button className="botao" disabled={ocupado}>{ocupado ? 'Salvando…' : inicial ? 'Salvar' : 'Criar'}</button>
      </div>
    </form>
  )
}

export function DialogoMercado({ avisar, fechar, segmentos, textoInicial = '' }: Comum & { textoInicial?: string }) {
  const [texto, setTexto] = useState(textoInicial)
  const [ocupado, iniciar] = useTransition()
  const itens = interpretarItens(texto)
  return (
    <form className="item-form" style={estilo} onSubmit={e => { e.preventDefault(); iniciar(async () => {
      const r = await adicionarAoMercado(texto); if (r.erro) return avisar(r.erro); avisar(itens.length === 1 ? `${itens[0].nome} na lista` : `${itens.length} itens na lista`); fechar() }) }}>
      <div className="dlg-topo">
        {segmentos ?? <span className="tipo-rotulo">Lista do mercado</span>}
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button>
      </div>
      <input className="nl-grande" autoFocus placeholder='"2 leite, banana, sabão em pó"' value={texto} onChange={e => setTexto(e.target.value)} aria-label="Itens" />
      <div className="nl-previa">
        {itens.length ? itens.map((i, n) => <span key={n} className="chip">{i.nome}{i.quantidade ? ` · ${i.quantidade}` : ''} · <small className="dica">{corredorSugerido(i.nome)}</small></span>)
          : <span className="dica">Vírgula separa os itens. O corredor vem do nome; quando você troca, ele lembra.</span>}
      </div>
      <div className="dlg-rodape"><button className="botao" disabled={ocupado || !itens.length}>{ocupado ? 'Salvando…' : 'Pôr na lista'}</button></div>
    </form>
  )
}
