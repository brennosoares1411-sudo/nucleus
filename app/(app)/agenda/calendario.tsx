'use client'
// Agenda · direção A (Grade): o Google Agenda com o visual do Nucleus. Cada dia é uma raia vertical de horas.
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Cake, ChevronLeft, ChevronRight, GripVertical, Layers, RefreshCw, Sparkle, Video, X } from 'lucide-react'
import type { Agenda, Item, Tarefa } from '@/lib/agenda'
import { diaDaSemana, hojeSP, somarDias } from '@/lib/linguagem'
import { Caixinha, diaCurto, hhmm, useItens } from '../itens'
import { adicionarAgendaIcs, apagarAgendaIcs, apagarAniversario, ligarAgenda, moverTarefa, salvarAniversario, salvarPreferencia, sincronizar } from '../acoes'
import { Notificacoes } from '../notificacoes'

export type Visao = 'semana' | 'dia' | 'mes' | 'lista'
const PXH = 60 // pixels por hora
const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

type Props = {
  visao: Visao | null; foco: string; hoje: string; de: string; itens: Item[]; semData: Tarefa[]
  agendas: Agenda[]; camadas: Record<string, boolean>; avisos: Record<string, boolean>
  pessoas: { id: string; nome: string; aniversario: string }[]
  google: { conectado: boolean; erro: string | null; retorno: string | null }
}

const dataNum = (d: string) => Number(d.slice(8, 10))
const segunda = (d: string) => somarDias(d, -((diaDaSemana(d) + 6) % 7))
const estilo = (o: Record<string, string | number>) => o as React.CSSProperties

function useAgora() {
  const [agora, setAgora] = useState<{ data: string; minuto: number } | null>(null)
  useEffect(() => { const f = () => setAgora(hojeSP()); f(); const t = setInterval(f, 60_000); return () => clearInterval(t) }, [])
  return agora
}

export function Calendario(p: Props) {
  const router = useRouter()
  const { abrir, avisar } = useItens()
  const [celular, setCelular] = useState(false)
  const [, iniciar] = useTransition()
  const painel = useRef<HTMLDialogElement>(null)
  const agora = useAgora()

  useEffect(() => {
    const mq = matchMedia('(max-width: 700px)')
    const f = () => setCelular(mq.matches); f(); mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  // Ao abrir: traz o que mudou no Google (no máximo a cada 2 min).
  useEffect(() => { if (p.google.conectado) iniciar(async () => { await sincronizar() }) }, [p.google.conectado])
  useEffect(() => {
    if (p.google.retorno === 'ok') avisar('Google Agenda conectado')
    if (p.google.retorno === 'erro') avisar('Não deu para conectar o Google Agenda; tente de novo')
  }, [p.google.retorno, avisar])

  const visao: Visao = p.visao ?? (celular ? 'dia' : 'semana')
  const ir = (d: string, v: Visao = visao) => router.push(`/agenda?d=${d}&v=${v}`)
  const urlPasso = (n: number) => `/agenda?d=${n === 0 ? p.hoje : visao === 'dia' ? somarDias(p.foco, n) : visao === 'semana' ? somarDias(p.foco, 7 * n)
    : visao === 'mes' ? `${mesSeguinte(p.foco, n)}-01` : somarDias(p.foco, 30 * n)}&v=${visao}`

  const titulo = (() => {
    const [a, m] = p.foco.split('-').map(Number)
    if (visao === 'mes' || visao === 'lista') return `${MESES[m - 1]}${a !== Number(p.hoje.slice(0, 4)) ? ` ${a}` : ''}`
    if (visao === 'dia') return p.foco === p.hoje ? 'Hoje' : p.foco === somarDias(p.hoje, 1) ? 'Amanhã' : diaCurto(p.foco)
    const s = segunda(p.foco), f = somarDias(s, 6)
    const mes = (d: string) => MESES[Number(d.slice(5, 7)) - 1].slice(0, 3)
    return s.slice(5, 7) === f.slice(5, 7) ? `${dataNum(s)}–${dataNum(f)} ${mes(s)}` : `${dataNum(s)} ${mes(s)} – ${dataNum(f)} ${mes(f)}`
  })()

  const mover = (id: string, data: string | null, hora: number | null) => iniciar(async () => {
    const r = await moverTarefa(id, data, hora == null ? null : hhmm(hora))
    avisar(r.erro ?? (data ? `Marcada: ${diaCurto(data)}${hora != null ? ` às ${hhmm(hora)}` : ''}` : 'Tarefa sem data'))
  })
  const props = { ...p, agora, abrir, mover }

  return (
    <main className="agenda" data-faixa="hoje">
      <header className="cab-agenda">
        <div className="cab-linha">
          <h1 className="pagina titulo">{titulo}</h1>
          <div className="cab-acoes">
            {/* Links pré-carregados: o período vizinho já está no aparelho. */}
            <Link className="btn-ic" prefetch href={urlPasso(-1)} aria-label="Anterior"><ChevronLeft size={20} /></Link>
            <Link className="btn-hoje" prefetch href={urlPasso(0)}>Hoje</Link>
            <Link className="btn-ic" prefetch href={urlPasso(1)} aria-label="Próximo"><ChevronRight size={20} /></Link>
            <button className="btn-ic" onClick={() => painel.current?.showModal()} aria-label="Agendas e camadas"><Layers size={20} /></button>
          </div>
        </div>
        <div className="cab-linha">
          <div className="segmentos">
            {(['dia', 'semana', 'mes', 'lista'] as const).filter(v => !(celular && v === 'semana')).map(v => (
              <button key={v} aria-pressed={visao === v} onClick={() => ir(p.foco, v)}>{{ dia: 'Dia', semana: 'Semana', mes: 'Mês', lista: 'Lista' }[v]}</button>))}
          </div>
          <label className="nl-rapido"><Sparkle size={18} />
            <input placeholder='Criar: "dentista sexta 15h"' onKeyDown={e => {
              const alvo = e.currentTarget
              if (e.key === 'Enter' && alvo.value.trim()) { abrir({ texto: alvo.value }); alvo.value = '' }
            }} />
          </label>
        </div>
      </header>

      {!p.google.conectado && (
        <div className="faixa-aviso">Conecte o Google Agenda para ver e criar eventos. As tarefas já funcionam.
          <a className="botao" href="/api/drive/conectar?para=agenda">Conectar Google Agenda</a></div>)}
      {p.google.conectado && p.google.erro && (
        <div className="faixa-aviso">O Google respondeu com erro: {p.google.erro}
          <button className="botao secundario" onClick={() => iniciar(async () => { const r = await sincronizar(true); avisar(r.erro ?? 'Sincronizado') })}><RefreshCw size={16} />Tentar de novo</button>
          <a className="botao secundario" href="/api/drive/conectar?para=agenda">Reconectar</a></div>)}

      {visao === 'semana' && <div className="agenda-corpo"><Grade dias={[0, 1, 2, 3, 4, 5, 6].map(n => somarDias(p.de, n))} {...props} /><Lado {...props} ir={ir} /></div>}
      {visao === 'dia' && <div className="agenda-corpo"><Grade dias={[p.foco]} {...props} /><Lado {...props} ir={ir} /></div>}
      {visao === 'mes' && <Mes {...props} ir={ir} />}
      {visao === 'lista' && <ListaDias {...props} />}

      <dialog className="criar painel-agendas" ref={painel} onClick={e => e.target === painel.current && painel.current?.close()}>
        <PainelAgendas {...p} fechar={() => painel.current?.close()} />
      </dialog>
    </main>
  )
}

function mesSeguinte(d: string, n: number) {
  const t = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 + n
  return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`
}

type Comum = Props & { agora: { data: string; minuto: number } | null; abrir: ReturnType<typeof useItens>['abrir']; mover: (id: string, d: string | null, h: number | null) => void }

const ordem = (a: Item, b: Item) => (a.ini ?? -1) - (b.ini ?? -1) || a.titulo.localeCompare(b.titulo)
const doDia = (itens: Item[], d: string) => itens.filter(i => i.data === d).sort(ordem)

/** Eventos que se cruzam dividem a largura, como no Google. */
function colunas(itens: Item[]) {
  const pos = new Map<Item, { c: number; n: number }>()
  let grupo: Item[] = [], fimGrupo = -1
  const fim = (i: Item) => Math.max(i.fim ?? 0, (i.ini ?? 0) + 30)
  const fechar = () => { const n = Math.max(...grupo.map(i => pos.get(i)!.c)) + 1; grupo.forEach(i => pos.get(i)!.n = n); grupo = [] }
  for (const i of itens) {
    if (grupo.length && i.ini! >= fimGrupo) fechar()
    const usados = grupo.filter(g => fim(g) > i.ini!).map(g => pos.get(g)!.c)
    let c = 0; while (usados.includes(c)) c++
    pos.set(i, { c, n: 1 }); grupo.push(i); fimGrupo = Math.max(fimGrupo, fim(i))
  }
  if (grupo.length) fechar()
  return pos
}

// Arrastar: tarefas sem data (e tarefas já na grade) para um dia ou horário.
const arrastar = (t: Tarefa) => ({ draggable: true, onDragStart: (e: React.DragEvent) => e.dataTransfer.setData('text/tarefa', t.id) })
function soltar(mover: Comum['mover'], data: string, comHora: boolean) {
  return {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('text/tarefa')) { e.preventDefault(); e.currentTarget.classList.add('sobre') } },
    onDragLeave: (e: React.DragEvent) => e.currentTarget.classList.remove('sobre'),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault(); e.currentTarget.classList.remove('sobre')
      const id = e.dataTransfer.getData('text/tarefa')
      const y = e.clientY - e.currentTarget.getBoundingClientRect().top
      if (id) mover(id, data, comHora ? Math.min(23.5 * 60, Math.round(y / PXH * 2) * 30) : null)
    },
  }
}

function ChipTopo({ i, abrir }: { i: Item; abrir: Comum['abrir'] }) {
  if (i.tarefa) return (
    <div className={`faixa-topo tf${i.tarefa.concluida_em ? ' feita' : ''}`} style={estilo({ '--cor': i.cor })} {...arrastar(i.tarefa)} onClick={() => abrir({ item: i })}>
      <Caixinha tarefa={i.tarefa} /><span>{i.titulo}</span></div>)
  if (i.href) return <Link className="faixa-topo" style={estilo({ '--cor': i.cor })} href={i.href}>{i.titulo}</Link>
  return <button className="faixa-topo" style={estilo({ '--cor': i.cor })} onClick={() => i.evento && abrir({ item: i })}>{i.tipo === 'aniversario' && <Cake size={13} />}{i.titulo}</button>
}

function Grade({ dias, itens, hoje, agora, abrir, mover }: Comum & { dias: string[] }) {
  const rolagem = useRef<HTMLDivElement>(null)
  useEffect(() => { if (rolagem.current) rolagem.current.scrollTop = 7 * PXH }, [])
  return (
    <div className="grade" style={estilo({ '--n': dias.length })}>
      <div className="rolagem" ref={rolagem}>
        <div className="grade-fixo">
          <div className="grade-cab"><div />{dias.map(d => (
            <Link key={d} href={`/agenda?d=${d}&v=dia`} className={d === hoje ? 'hoje' : d < hoje ? 'passou' : ''}>
              <small>{SEMANA[diaDaSemana(d)].slice(0, 3)}</small><b className="titulo">{dataNum(d)}</b></Link>))}</div>
          <div className="grade-topo"><div className="rot-dia-todo">DIA TODO</div>{dias.map(d => (
            <div key={d} {...soltar(mover, d, false)}>{doDia(itens, d).filter(i => i.ini == null).map(i => <ChipTopo key={i.chave} i={i} abrir={abrir} />)}</div>))}</div>
        </div>
        <div className="grade-corpo">
          <div className="horas">{Array.from({ length: 24 }, (_, h) => <span key={h}>{h ? `${h}h` : ''}</span>)}</div>
          {dias.map(d => {
            const comHora = doDia(itens, d).filter(i => i.ini != null)
            const pos = colunas(comHora)
            return (
              <div key={d} className={`coluna${d < hoje ? ' passou' : ''}`} style={{ height: 24 * PXH }} {...soltar(mover, d, true)}
                onDoubleClick={e => { const y = e.clientY - e.currentTarget.getBoundingClientRect().top; abrir({ tipo: 'evento', data: d, hora: Math.floor(y / PXH * 2) * 30 }) }}>
                {comHora.map(i => <Bloco key={i.chave} i={i} lugar={pos.get(i)!} passou={d < hoje || (d === agora?.data && (i.fim ?? 0) <= agora.minuto)} abrir={abrir} />)}
                {agora?.data === d && <div className="agora-linha" style={{ top: agora.minuto / 60 * PXH }} />}
              </div>)
          })}
        </div>
      </div>
    </div>
  )
}

function Bloco({ i, lugar, passou, abrir }: { i: Item; lugar: { c: number; n: number }; passou: boolean; abrir: Comum['abrir'] }) {
  const dur = (i.fim ?? i.ini! + 30) - i.ini!
  const s = estilo({ '--cor': i.cor, top: i.ini! / 60 * PXH, minHeight: Math.max(28, dur / 60 * PXH - 2), left: `calc(${lugar.c / lugar.n * 100}% + 2px)`, width: `calc(${100 / lugar.n}% - 4px)` })
  if (i.tarefa) return (
    <div className={`bloco tf${i.tarefa.concluida_em ? ' feita' : ''}`} style={s} {...arrastar(i.tarefa)} onClick={() => abrir({ item: i })}>
      <Caixinha tarefa={i.tarefa} /><b>{i.titulo}</b></div>)
  if (!i.evento) return <Link className={`bloco${dur <= 60 ? ' curto' : ''}${passou ? ' passou' : ''}`} style={s} href={i.href ?? '/agenda'}><span className="hb">{hhmm(i.ini)}</span><b>{i.titulo}</b></Link>
  const e = i.evento
  const pendente = e.minha_resposta === 'needsAction'
  return (
    <button className={`bloco${dur <= 60 ? ' curto' : ''}${passou ? ' passou' : ''}${pendente ? ' pendente' : ''}${e.minha_resposta === 'declined' ? ' recusado' : ''}`} style={s} onClick={() => abrir({ item: i })}>
      <span className="hb">{hhmm(i.ini)}</span><b>{i.titulo}</b>
      {dur > 60 && e.local && <span>{e.local}</span>}
      {e.meet_url && <span><Video size={13} /> Meet</span>}
      {pendente && <span>Convite: responder</span>}
    </button>)
}

function Lado({ foco, hoje, semData, mover, abrir, ir }: Comum & { ir: (d: string, v?: Visao) => void }) {
  const ini = segunda(`${foco.slice(0, 7)}-01`), sem = segunda(foco)
  return (
    <aside className="lado">
      <div className="mini">
        <h4>{MESES[Number(foco.slice(5, 7)) - 1]}</h4>
        <div className="mini-grade">
          {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, n) => <span key={n} className="h">{x}</span>)}
          {Array.from({ length: 42 }, (_, n) => somarDias(ini, n)).map(d => (
            <button key={d} onClick={() => ir(d)} className={`${d === hoje ? 'hoje' : d >= sem && d < somarDias(sem, 7) ? 'sem' : ''}${d.slice(5, 7) !== foco.slice(5, 7) ? ' fora' : ''}`}>{dataNum(d)}</button>))}
        </div>
      </div>
      <div className="gaveta" {...soltar(mover, '', false)} onDrop={e => { e.preventDefault(); e.currentTarget.classList.remove('sobre'); const id = e.dataTransfer.getData('text/tarefa'); if (id) mover(id, null, null) }}>
        <h3 className="titulo">Sem data <small>{semData.length}</small></h3>
        <p className="dica">Arraste para um dia ou horário.</p>
        {semData.map(t => (
          <div key={t.id} className="tarefa-arrastavel" {...arrastar(t)} onClick={() => abrir({ item: { chave: `t:${t.id}`, tipo: 'tarefa', titulo: t.titulo, data: '', ini: null, fim: null, cor: 'var(--hoje)', tarefa: t } })}>
            <GripVertical size={16} /><span>{t.titulo}</span></div>))}
      </div>
    </aside>
  )
}

function Mes({ itens, foco, hoje, abrir, ir }: Comum & { ir: (d: string, v?: Visao) => void }) {
  const ini = segunda(`${foco.slice(0, 7)}-01`)
  const router = useRouter()
  return (
    <div className="mes">
      <div className="mes-sem">{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(s => <span key={s}>{s}</span>)}</div>
      <div className="mes-grade">
        {Array.from({ length: 42 }, (_, n) => somarDias(ini, n)).map(d => {
          const lista = doDia(itens, d).filter(i => !i.tarefa?.concluida_em)
          return (
            <div key={d} className={`mes-dia${d.slice(5, 7) !== foco.slice(5, 7) ? ' fora' : ''}${d === hoje ? ' hoje' : ''}`}>
              <button className="mes-num" onClick={() => ir(d, 'dia')}>{dataNum(d)}</button>
              {lista.slice(0, 3).map(i => (
                <button key={i.chave} className={`chip-mes${i.ini == null && !i.tarefa ? ' cheio' : ''}`} style={estilo({ '--cor': i.cor })} onClick={() => i.href ? router.push(i.href) : (i.tarefa || i.evento) && abrir({ item: i })}>
                  {(i.ini != null || i.tarefa) && <span className="pt" />}{i.ini != null && <span className="hm">{hhmm(i.ini).replace(':00', 'h')}</span>}{i.titulo}</button>))}
              {lista.length > 3 && <button className="mais-itens" onClick={() => ir(d, 'dia')}>+{lista.length - 3}</button>}
            </div>)
        })}
      </div>
    </div>
  )
}

function ListaDias({ itens, de, hoje, abrir }: Comum) {
  const dias = [...new Set(itens.map(i => i.data))].sort().filter(d => d >= de)
  const router = useRouter()
  if (!dias.length) return <p className="livre">Nada marcado nos próximos 30 dias.</p>
  return (
    <div className="lista">
      {dias.map(d => (
        <section key={d} className={`lista-dia${d === hoje ? ' hoje' : ''}`}>
          <h3><b className="titulo">{dataNum(d)}</b><span>{d === hoje ? 'Hoje' : diaCurto(d)}</span></h3>
          <div>{doDia(itens, d).filter(i => !i.tarefa?.concluida_em).map(i => (
            <button key={i.chave} className="linha-lista" style={estilo({ '--cor': i.cor })} onClick={() => i.href ? router.push(i.href) : (i.tarefa || i.evento) && abrir({ item: i })}>
              <span className="hm">{i.ini != null ? hhmm(i.ini) : 'Dia todo'}</span><span className="pt" />
              <span><b>{i.titulo}</b><br /><small>{i.evento?.local ?? (i.tarefa ? 'Tarefa' : i.tipo === 'aniversario' ? 'Aniversário' : i.tipo === 'conta' ? 'Finanças' : i.tipo === 'casa' ? 'Casa' : i.tipo === 'refeicao' ? 'Refeição' : i.tipo === 'treino' ? 'Treino' : i.tipo === 'documento' ? 'Documento' : '')}</small></span>
              {i.evento?.meet_url && <Video size={18} />}
            </button>))}</div>
        </section>))}
    </div>
  )
}

function PainelAgendas({ agendas, camadas, avisos, pessoas, google, fechar }: Props & { fechar: () => void }) {
  const { avisar } = useItens()
  const [ocupado, iniciar] = useTransition()
  const [nome, setNome] = useState(''), [data, setData] = useState('')
  const rodar = (f: () => Promise<{ erro?: string }>, ok?: string) => iniciar(async () => { const r = await f(); if (r.erro) avisar(r.erro); else if (ok) avisar(ok) })
  return (
    <div className="painel">
      <div className="dlg-topo"><h2 className="titulo">Agendas e camadas</h2><button className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button></div>
      <h3>Google Agenda</h3>
      {!google.conectado && <a className="botao" href="/api/drive/conectar?para=agenda">Conectar Google Agenda</a>}
      {agendas.filter(a => !a.ics_url).map(a => (
        <label key={a.google_id} className="ag-linha">
          <input type="checkbox" checked={a.ligada} disabled={ocupado} onChange={e => rodar(() => ligarAgenda(a.google_id, e.target.checked))} />
          <span className="bolinha" style={estilo({ '--cor': a.cor })} /><span>{a.nome}</span>{!a.pode_editar && <small>só leitura</small>}
        </label>))}
      {google.conectado && <button className="botao secundario" disabled={ocupado} onClick={() => rodar(() => sincronizar(true), 'Sincronizado')}><RefreshCw size={16} />Sincronizar agora</button>}

      <AgendasIcs agendas={agendas.filter(a => a.ics_url)} ocupado={ocupado} rodar={rodar} />

      <h3>Camadas do Nucleus</h3>
      <label className="ag-linha">
        <input type="checkbox" checked={camadas.aniversarios !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('camadas', { ...camadas, aniversarios: e.target.checked }))} />
        <span className="bolinha" style={estilo({ '--cor': '#2dd2bf' })} /><span>Aniversários</span></label>
      <label className="ag-linha">
        <input type="checkbox" checked={camadas.contas !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('camadas', { ...camadas, contas: e.target.checked }))} />
        <span className="bolinha" style={estilo({ '--cor': '#34d27f' })} /><span>Contas (faturas, fixas e salário)</span></label>
      <label className="ag-linha">
        <input type="checkbox" checked={camadas.casa !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('camadas', { ...camadas, casa: e.target.checked }))} />
        <span className="bolinha" style={estilo({ '--cor': '#ffb51f' })} /><span>Casa (rotinas e pendências com prazo)</span></label>
      <label className="ag-linha">
        <input type="checkbox" checked={camadas.refeicoes !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('camadas', { ...camadas, refeicoes: e.target.checked }))} />
        <span className="bolinha" style={estilo({ '--cor': '#ffb51f' })} /><span>Refeições (cardápio da semana)</span></label>
      <label className="ag-linha">
        <input type="checkbox" checked={camadas.treino !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('camadas', { ...camadas, treino: e.target.checked }))} />
        <span className="bolinha" style={estilo({ '--cor': '#ff6d4d' })} /><span>Treino (do Hevy)</span></label>
      <label className="ag-linha">
        <input type="checkbox" checked={camadas.documentos !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('camadas', { ...camadas, documentos: e.target.checked }))} />
        <span className="bolinha" style={estilo({ '--cor': '#ffb51f' })} /><span>Vencimento de documentos</span></label>

      <h3>Aniversários</h3>
      {pessoas.map(x => (
        <div key={x.id} className="ag-linha"><span>{x.nome}</span><small>{x.aniversario.slice(8, 10)}/{x.aniversario.slice(5, 7)}{x.aniversario.startsWith('1900') ? '' : `/${x.aniversario.slice(0, 4)}`}</small>
          <button className="btn-icone" aria-label={`Tirar o aniversário de ${x.nome}`} onClick={() => rodar(() => apagarAniversario(x.id))}><X size={16} /></button></div>))}
      <form className="add-aniversario" onSubmit={e => { e.preventDefault(); rodar(() => salvarAniversario(nome, data), 'Aniversário salvo'); setNome(''); setData('') }}>
        <input placeholder="Nome" value={nome} onChange={e => setNome(e.target.value)} />
        <input type="date" value={data} onChange={e => setData(e.target.value)} aria-label="Data de nascimento" />
        <button className="botao secundario" disabled={ocupado}>Adicionar</button>
      </form>
      <p className="dica">Sem o ano? Use 1900. Os aniversários do Google ficam desligados para não aparecerem duas vezes.</p>

      <h3>Notificações</h3>
      {([['compromissos', 'Compromissos'], ['tarefas', 'Tarefas com hora'], ['aniversarios', 'Aniversários (9h)'], ['wishlist', 'Wishlist: preço que baixou'], ['gastos', 'Lembrete de gastos às 21h (só em dia sem lançamento)'], ['financas', 'Finanças: fatura, contas, orçamento, gasto fora do padrão (9h)'], ['casa', 'Casa: rotinas atrasadas e o que vence no estoque (9h)'], ['look', 'Guarda-roupa: clima e look do dia (7h)'], ['episodios', 'Séries: episódio novo (9h)'], ['documentos', 'Documentos: vencimentos 60/30/7 dias (9h)']] as const).map(([k, n]) => (
        <label key={k} className="ag-linha">
          <input type="checkbox" checked={avisos[k] !== false} disabled={ocupado} onChange={e => rodar(() => salvarPreferencia('avisos', { ...avisos, [k]: e.target.checked }))} /><span>{n}</span></label>))}
      <Notificacoes />
    </div>
  )
}

const CORES_ICS = ['#b8c4ff', '#9bd1ff', '#c9e88a', '#ffd66b', '#ffb4a2', '#d8b4fe']

/** Calendário do trabalho (ou qualquer outro) por link .ics: só leitura, atualiza a cada 10 minutos. */
function AgendasIcs({ agendas, ocupado, rodar }: { agendas: Agenda[]; ocupado: boolean; rodar: (f: () => Promise<{ erro?: string }>, ok?: string) => void }) {
  const [nova, setNova] = useState<{ nome: string; url: string; cor: string } | null>(null)
  const quando = (em: string) => new Date(em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  return <>
    <h3>Trabalho e outras agendas (link .ics)</h3>
    {agendas.map(a => (
      <div key={a.google_id} className="ag-linha">
        <input type="checkbox" checked={a.ligada} disabled={ocupado} aria-label={`Mostrar ${a.nome}`} onChange={e => rodar(() => ligarAgenda(a.google_id, e.target.checked))} />
        <span className="bolinha" style={estilo({ '--cor': a.cor })} />
        <span>{a.nome}<br /><small>{a.ics_erro ? `Erro: ${a.ics_erro}` : a.ics_em ? `atualizada ${quando(a.ics_em)}` : 'só leitura'}</small></span>
        <button className="btn-icone" disabled={ocupado} aria-label={`Tirar ${a.nome}`} onClick={() => confirm(`Tirar a agenda "${a.nome}" do Nucleus? (No calendário original nada muda.)`) && rodar(() => apagarAgendaIcs(a.google_id), 'Agenda tirada')}><X size={16} /></button>
      </div>))}
    {nova ? <form className="add-aniversario" style={{ flexWrap: 'wrap' }} onSubmit={e => { e.preventDefault(); rodar(async () => { const r = await adicionarAgendaIcs(nova.nome, nova.url, nova.cor); if (!r.erro) setNova(null); return r }, 'Agenda ligada') }}>
      <input placeholder="Nome (ex.: Trabalho)" value={nova.nome} onChange={e => setNova({ ...nova, nome: e.target.value })} />
      <input placeholder="https://… .ics ou webcal://…" value={nova.url} onChange={e => setNova({ ...nova, url: e.target.value })} required inputMode="url" autoComplete="off" style={{ flex: '1 1 100%' }} />
      <span style={{ display: 'flex', gap: 6 }}>{CORES_ICS.map(c => <button type="button" key={c} aria-label={`Cor ${c}`} aria-pressed={nova.cor === c} onClick={() => setNova({ ...nova, cor: c })}
        style={{ width: 26, height: 26, borderRadius: 99, background: c, border: nova.cor === c ? '3px solid var(--tinta)' : '1px solid var(--linha)' }} />)}</span>
      <button className="botao" disabled={ocupado || !nova.url.trim()}>{ocupado ? 'Conferindo…' : 'Ligar'}</button>
      <button type="button" className="botao secundario" onClick={() => setNova(null)}>Cancelar</button>
    </form> : <button className="botao secundario" onClick={() => setNova({ nome: 'Trabalho', url: '', cor: CORES_ICS[0] })}>+ Ligar agenda do trabalho</button>}
    <details className="dica">
      <summary>Onde pegar o link .ics</summary>
      <p><b>Outlook / Microsoft 365 (Teams):</b> outlook.office.com › Configurações (engrenagem) › Calendário › Calendários compartilhados › <i>Publicar um calendário</i> › escolha o calendário e &quot;Pode exibir todos os detalhes&quot; › Publicar › copie o link <b>ICS</b>.</p>
      <p><b>Google Workspace:</b> calendar.google.com (na conta do trabalho) › Configurações › clique no calendário › <i>Endereço secreto no formato iCal</i> › copie.</p>
      <p><b>iCloud:</b> app Calendário › (i) ao lado do calendário › Calendário Público › copie o link (webcal://).</p>
      <p>Só leitura: o Nucleus mostra e avisa, não cria nem muda nada no calendário do trabalho. Se a empresa bloquear a publicação, o Outlook não mostra a opção: aí não tem como por link.</p>
    </details>
  </>
}
