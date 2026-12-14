'use client'
// Balões da Agenda: o detalhe de um item e a criação rápida (evento ou tarefa), como no Google.
import Link from 'next/link'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlignLeft, Bell, Calendar, CalendarX, Clock, Copy, ExternalLink, ListTodo, MapPin, Pencil, Repeat, Star, Trash2, Users, Video, X } from 'lucide-react'
import type { Agenda, Item, Lista } from '@/lib/agenda'
import { descreverRepeticao, somarDias } from '@/lib/linguagem'
import { hm, longo, NOME_CAMADA, camadaDe, type Ret } from './util'

export function Pop({ ancora, fechar, children }: { ancora: Ret; fechar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current!, w = el.offsetWidth, h = el.offsetHeight, W = innerWidth, H = innerHeight
    let x = ancora.right + 8
    if (x + w > W - 8) x = ancora.left - w - 8
    if (x < 8) x = Math.max(8, (W - w) / 2)
    setPos({ left: x, top: Math.max(8, Math.min(ancora.top, H - h - 8)) })
  }, [ancora])
  useEffect(() => {
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) fechar() }
    document.addEventListener('pointerdown', fora, true)
    return () => document.removeEventListener('pointerdown', fora, true)
  }, [fechar])
  return <div className="g-pop" ref={ref} role="dialog" style={pos ?? { visibility: 'hidden', left: 0, top: 0 }}>{children}</div>
}

const RESPOSTA: Record<string, string> = { accepted: 'vai', declined: 'não vai', tentative: 'talvez', needsAction: 'sem resposta' }
const lembrete = (m: number) => m === 0 ? 'Na hora' : m < 60 ? `${m} minutos antes` : m < 1440 ? `${m / 60} hora${m >= 120 ? 's' : ''} antes` : `${m / 1440} dia${m >= 2880 ? 's' : ''} antes`

type PropsDetalhe = {
  i: Item; agenda?: Agenda; lista?: Lista; editavel: boolean
  fechar: () => void; editar: () => void; apagar: () => void; duplicar: () => void; concluir: () => void
  responder: (r: 'accepted' | 'tentative' | 'declined') => void
}

export function Detalhe({ i, agenda, lista, editavel, fechar, editar, apagar, duplicar, concluir, responder }: PropsDetalhe) {
  const e = i.evento, t = i.tarefa
  const fimDia = e?.dia_fim ? somarDias(e.dia_fim, -1) : null
  const quando = i.ini != null ? `${longo(i.data)} · ${t ? hm(i.ini) : `${hm(i.ini)} – ${hm(i.fim ?? i.ini + 30)}`}`
    : e?.dia_inicio && fimDia && fimDia > e.dia_inicio ? `${longo(e.dia_inicio)} – ${longo(fimDia).split(', ')[1]}` : longo(i.data)
  const vao = e?.convidados?.filter(c => c.resposta === 'accepted').length ?? 0
  const camada = camadaDe(i)
  return (
    <>
      <div className="acoes">
        {editavel && <>
          <button type="button" className="g-ic" onClick={editar} aria-label="Editar" title="Editar (E)"><Pencil size={18} /></button>
          <button type="button" className="g-ic" onClick={apagar} aria-label="Apagar" title="Apagar (Delete)"><Trash2 size={18} /></button>
          <button type="button" className="g-ic" onClick={duplicar} aria-label="Duplicar" title="Duplicar"><Copy size={18} /></button></>}
        {i.href && <Link className="g-ic" href={i.href} aria-label="Abrir no módulo" title="Abrir no módulo"><ExternalLink size={18} /></Link>}
        <button type="button" className="g-ic" onClick={fechar} aria-label="Fechar"><X size={18} /></button>
      </div>
      <div className="g-lin" style={{ '--c': i.cor } as React.CSSProperties}>
        <span className="q" />
        <div>
          <h3>{i.titulo}</h3><p>{quando}</p>
          {i.href && <small>Vem de {NOME_CAMADA[camada] ?? 'outro módulo'} no Nucleus</small>}
          {(e?.serie_id || t?.repeticao) && <small style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Repeat size={13} />{t?.repeticao ? descreverRepeticao(t.repeticao) : 'Evento que se repete'}</small>}
        </div>
      </div>
      {e?.meet_url && <div className="g-lin"><Video size={20} /><div><a className="g-meet" href={e.meet_url} target="_blank" rel="noreferrer"><Video size={18} />Entrar com o Google Meet</a><br /><small>{e.meet_url.replace('https://', '')}</small></div></div>}
      {e?.local && <div className="g-lin"><MapPin size={20} /><p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.local)}`} target="_blank" rel="noreferrer">{e.local}</a></p></div>}
      {e?.convidados && e.convidados.length > 0 && (
        <div className="g-lin"><Users size={20} /><p>{e.organizador ? `Organizado por ${e.organizador}` : `${e.convidados.length} convidado${e.convidados.length > 1 ? 's' : ''}`}<br />
          <small>{e.organizador ? `${e.convidados.length} convidados · ${vao} vão` : e.convidados.filter(c => !c.eu).slice(0, 4).map(c => `${c.nome ?? c.email} (${RESPOSTA[c.resposta ?? ''] ?? '…'})`).join(', ')}</small></p></div>)}
      {e?.lembrete_min != null && <div className="g-lin"><Bell size={20} /><p>{lembrete(e.lembrete_min)}</p></div>}
      {t?.lembrete_min != null && t.hora && <div className="g-lin"><Bell size={20} /><p>{lembrete(t.lembrete_min)}</p></div>}
      {t?.prazo && <div className="g-lin"><CalendarX size={20} /><p>Prazo: {longo(t.prazo)}</p></div>}
      {t?.importante && <div className="g-lin"><Star size={20} /><p>Importante</p></div>}
      {(e?.descricao || t?.notas) && <div className="g-lin"><AlignLeft size={20} /><p className="desc">{e?.descricao ?? t?.notas}</p></div>}
      {t && <div className="g-lin"><ListTodo size={20} /><p>{lista ? `Lista ${lista.nome}` : 'Sem lista'}</p></div>}
      {e && <div className="g-lin"><Calendar size={20} /><p>{agenda?.nome ?? 'Google Agenda'}{e.link && <> · <a href={e.link} target="_blank" rel="noreferrer">abrir no Google</a></>}</p></div>}
      {e?.minha_resposta && (
        <div className="g-lin"><span /><div className="g-rsvp"><span>Vai?</span>
          {([['accepted', 'Sim'], ['declined', 'Não'], ['tentative', 'Talvez']] as const).map(([k, n]) => (
            <button type="button" key={k} aria-pressed={e.minha_resposta === k} onClick={() => responder(k)}>{n}</button>))}</div></div>)}
      {t && <div className="g-rod"><button type="button" className="g-bt s" onClick={concluir}>{t.concluida_em ? 'Marcar como não concluída' : 'Marcar como concluída'}</button></div>}
    </>
  )
}

export type Novo = { data: string; ini: number | null; fim: number | null; quer: 'evento' | 'tarefa' }

type PropsRapido = {
  novo: Novo; listas: Lista[]; listaPadrao: string; podeEvento: boolean
  mudarTipo: (t: 'evento' | 'tarefa') => void; fechar: () => void
  salvar: (d: { titulo: string; local: string; convidados: string[]; lista: string }) => void
  mais: (d: { titulo: string; lista: string }) => void
}

export function Rapido({ novo, listas, listaPadrao, podeEvento, mudarTipo, fechar, salvar, mais }: PropsRapido) {
  const [titulo, setTitulo] = useState(''), [local, setLocal] = useState(''), [convidados, setConvidados] = useState(''), [lista, setLista] = useState(listaPadrao)
  const tarefa = novo.quer === 'tarefa'
  const ir = () => salvar({ titulo, local, convidados: convidados.split(/[,;\s]+/).filter(x => x.includes('@')), lista })
  return (
    <form onSubmit={e => { e.preventDefault(); ir() }}>
      <div className="acoes"><button type="button" className="g-ic" onClick={fechar} aria-label="Fechar"><X size={18} /></button></div>
      <div className="g-qc">
        <input className="t" autoFocus value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Adicionar título" aria-label="Título" />
        <div className="g-seg">{(['evento', 'tarefa'] as const).map(k => (
          <button type="button" key={k} aria-pressed={novo.quer === k} onClick={() => mudarTipo(k)}>{k === 'evento' ? 'Evento' : 'Tarefa'}</button>))}</div>
        <div className="g-lin"><Clock size={20} /><p>{longo(novo.data)}{novo.ini == null ? ' · Dia inteiro' : tarefa ? ` · ${hm(novo.ini)}` : ` · ${hm(novo.ini)} – ${hm(novo.fim ?? novo.ini + 60)}`}</p></div>
        {!tarefa && !podeEvento && <div className="g-lin"><span /><small>Conecte o Google Agenda (engrenagem, no alto) para criar eventos; tarefas funcionam sem ele.</small></div>}
        {!tarefa && <>
          <div className="g-lin"><Users size={20} /><input value={convidados} onChange={e => setConvidados(e.target.value)} placeholder="Adicionar convidados (e-mail)" /></div>
          <div className="g-lin"><MapPin size={20} /><input value={local} onChange={e => setLocal(e.target.value)} placeholder="Adicionar local" /></div></>}
        {tarefa && <div className="g-lin"><ListTodo size={20} /><select value={lista} onChange={e => setLista(e.target.value)} aria-label="Lista">
          <option value="">Sem lista</option>{listas.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></div>}
        <div className="g-rod">
          <button type="button" className="g-bt s" onClick={() => mais({ titulo, lista })}>Mais opções</button>
          <button className="g-bt p" disabled={!tarefa && !podeEvento}>Salvar</button>
        </div>
      </div>
    </form>
  )
}
