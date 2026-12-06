'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { AlignLeft, CalendarRange, CalendarSync, CircleCheck, Inbox, Link2, Plus, Repeat, Star, Sun, X } from 'lucide-react'
import { itemDeTarefa, type Lista, type Tarefa } from '@/lib/agenda'
import { descreverRepeticao, somarDias } from '@/lib/linguagem'
import { Caixinha, diaCurto, useItens } from '../itens'
import { apagarLista, salvarLista } from '../acoes'

export type VisaoTarefas = 'hoje' | '7dias' | 'semdata' | 'concluidas'
const CORES = ['#5b8cff', '#ffb51f', '#34d27f', '#ff6d4d', '#d38bff', '#2dd2bf']
const estilo = (o: Record<string, string>) => o as React.CSSProperties

type Props = { visao: VisaoTarefas; lista: string | null; hoje: string; listas: Lista[]; abertas: Tarefa[]; concluidas: Tarefa[] }

export function TelaTarefas({ visao, lista, hoje, listas, abertas, concluidas }: Props) {
  const { abrir, avisar } = useItens()
  const [ocupado, iniciar] = useTransition()
  const [nova, setNova] = useState<string | null>(null)
  const filtro = (t: Tarefa) => !lista || t.lista_id === lista
  const ab = abertas.filter(filtro)
  const atrasadas = ab.filter(t => t.data && t.data < hoje)
  const deHoje = [...ab.filter(t => t.data === hoje), ...concluidas.filter(filtro).filter(t => t.data === hoje)]
  const semana = ab.filter(t => t.data && t.data > hoje && t.data <= somarDias(hoje, 7))
  const semData = ab.filter(t => !t.data)
  const url = (v: VisaoTarefas, l = lista) => `/tarefas?v=${v}${l ? `&lista=${l}` : ''}`

  const linha = (t: Tarefa, extra?: React.ReactNode) => {
    const item = itemDeTarefa(t, listas)
    const l = listas.find(x => x.id === t.lista_id)
    return (
      <div key={t.id} className={`tarefa${t.concluida_em ? ' feita' : ''}`} style={estilo({ '--cor': item.cor })} onClick={() => abrir({ item })}>
        <Caixinha tarefa={t} />
        <div>
          <div className="t-titulo">{t.titulo}{t.importante && <Star size={16} className="estrela" />}</div>
          <div className="t-meta">
            {extra}
            {l && <span><span className="bolinha" style={estilo({ '--cor': l.cor })} />{l.nome}</span>}
            {t.prazo && <span>Prazo {diaCurto(t.prazo)}</span>}
            {t.repeticao && <span><Repeat size={13} />{descreverRepeticao(t.repeticao)}</span>}
            {t.no_google && <span><CalendarSync size={13} />No Google</span>}
            {t.anexo_url && <span><Link2 size={13} />Anexo</span>}
            {t.notas && <span><AlignLeft size={13} />{t.notas.slice(0, 60)}</span>}
          </div>
        </div>
        {t.hora && <span className="t-hora titulo">{t.hora.slice(0, 5)}</span>}
      </div>)
  }
  const nova_ = (texto: string) => <label className="add-tarefa"><Plus size={20} />
    <input placeholder={texto} onKeyDown={e => { const a = e.currentTarget; if (e.key === 'Enter' && a.value.trim()) { abrir({ texto: a.value + (visao === 'hoje' && !/\b(hoje|amanh|segunda|terça|terca|quarta|quinta|sexta|s[aá]bado|domingo|dia \d|\d\/)/i.test(a.value) ? ' hoje' : ''), tipo: 'tarefa' }); a.value = '' } }} /></label>

  let corpo: React.ReactNode
  if (visao === 'hoje') corpo = <>
    {atrasadas.length > 0 && <section className="bloco-tarefas atrasadas"><h2 className="titulo">Atrasadas <small>não mudam de data sozinhas</small></h2>
      {atrasadas.map(t => linha(t, <span className="venceu">{diaCurto(t.data!)}</span>))}</section>}
    <section className="bloco-tarefas"><h2 className="titulo">Hoje <small>{diaCurto(hoje)}</small></h2>
      {deHoje.sort((a, b) => Number(Boolean(a.concluida_em)) - Number(Boolean(b.concluida_em)) || (a.hora ?? '99').localeCompare(b.hora ?? '99')).map(t => linha(t))}
      {nova_('Nova tarefa: "comprar pilha #casa"')}</section></>
  if (visao === '7dias') corpo = <>{Array.from({ length: 7 }, (_, n) => somarDias(hoje, n + 1)).map(d => {
    const t = semana.filter(x => x.data === d)
    return t.length > 0 && <section key={d} className="bloco-tarefas"><h2 className="titulo">{d === somarDias(hoje, 1) ? 'Amanhã' : diaCurto(d)}</h2>{t.map(x => linha(x))}</section>
  })}{semana.length === 0 && <p className="livre">Nada nos próximos 7 dias.</p>}{nova_('Nova tarefa: "lavar o carro sábado"')}</>
  if (visao === 'semdata') corpo = <section className="bloco-tarefas"><h2 className="titulo">Sem data <small>arraste na Agenda para marcar</small></h2>
    {semData.map(t => linha(t))}{nova_('Nova tarefa sem data')}</section>
  if (visao === 'concluidas') corpo = <section className="bloco-tarefas"><h2 className="titulo">Concluídas</h2>
    {concluidas.filter(filtro).map(t => linha(t, t.data && <span>{diaCurto(t.data)}</span>))}
    {concluidas.length === 0 && <p className="livre">Nada concluído ainda.</p>}</section>

  const vis = (v: VisaoTarefas, nome: string, n: number | null, Icone: typeof Sun) => (
    <Link href={url(v)} aria-pressed={visao === v}><Icone size={18} />{nome}{n != null && <small>{n}</small>}</Link>)

  return (
    <main data-faixa="hoje">
      <header className="cab-fin"><h1 className="pagina titulo">Tarefas</h1></header>
      <div className="tarefas">
        <nav className="visoes">
          {vis('hoje', 'Hoje', deHoje.filter(t => !t.concluida_em).length + atrasadas.length, Sun)}
          {vis('7dias', '7 dias', semana.length, CalendarRange)}
          {vis('semdata', 'Sem data', semData.length, Inbox)}
          {vis('concluidas', 'Concluídas', null, CircleCheck)}
          <h4>Listas</h4>
          {lista && <Link className="lst" href={url(visao, null)}>Todas as listas</Link>}
          {listas.map(l => (
            <div key={l.id} className={`lst${lista === l.id ? ' ativa' : ''}`}>
              <Link href={url(visao, l.id)}><span className="bolinha" style={estilo({ '--cor': l.cor })} />{l.nome}<small>{abertas.filter(t => t.lista_id === l.id).length}</small></Link>
              <button aria-label={`Apagar a lista ${l.nome}`} disabled={ocupado} onClick={() => confirm(`Apagar a lista "${l.nome}"? As tarefas ficam, sem lista.`) && iniciar(async () => { const r = await apagarLista(l.id); avisar(r.erro ?? 'Lista apagada') })}><X size={14} /></button>
            </div>))}
          {nova == null
            ? <button className="lst" onClick={() => setNova('')}><Plus size={16} />Nova lista</button>
            : <form className="nova-lista" onSubmit={e => { e.preventDefault(); const cor = (new FormData(e.currentTarget).get('cor') as string) || CORES[0]
                iniciar(async () => { const r = await salvarLista(nova, cor); avisar(r.erro ?? 'Lista criada'); if (!r.erro) setNova(null) }) }}>
                <input autoFocus placeholder="Nome da lista" value={nova} onChange={e => setNova(e.target.value)} />
                <div className="cores">{CORES.map((c, i) => <label key={c} style={estilo({ '--cor': c })}><input type="radio" name="cor" value={c} defaultChecked={i === 0} /></label>)}</div>
                <button className="botao" disabled={ocupado}>Criar</button>
              </form>}
        </nav>
        <div>{corpo}</div>
      </div>
    </main>
  )
}
