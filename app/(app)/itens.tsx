'use client'
// Diálogo único de criar/ver/editar evento ou tarefa. Abre pelo "+", pela Agenda, por Tarefas e pelo Início.
import { createContext, useContext, useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { Check as IconeCheck, Star, Trash2, X } from 'lucide-react'
import { descreverRepeticao, hojeSP, interpretar, somarDias, type Interpretado } from '@/lib/linguagem'
import type { Agenda, Item, Lista, Tarefa } from '@/lib/agenda'
import { apagarEvento, apagarTarefa, concluirTarefa, responderConvite, salvarEvento, salvarTarefa } from './acoes'
import type { Categoria, Conta } from '@/lib/financas-banco'
import { DialogoGasto, pareceGasto } from './financas/lancar'
import { DialogoMercado, DialogoPendencia, type Comodo } from './casa/dialogos'
import { EnviarFotos } from './guarda-roupa/dialogos'
import { DialogoDiario } from './diario/dialogos'

export type Abertura = { texto?: string; item?: Item; tipo?: 'evento' | 'tarefa' | 'gasto' | 'pendencia' | 'mercado' | 'peca' | 'diario'; data?: string; hora?: number | null; horaFim?: number | null; titulo?: string; lista?: string }
type Base = { listas: Lista[]; agendas: Agenda[]; googleAgenda: boolean; contas: Conta[]; categorias: Categoria[]; comodos: Comodo[] }
type Ctx = Base & { abrir: (a?: Abertura) => void; avisar: (t: string) => void }
const Contexto = createContext<Ctx | null>(null)
export const useItens = () => useContext(Contexto)!

export const hhmm = (min: number | null) => min == null ? '' : `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const paraMin = (h: string) => h ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) : null
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export function diaCurto(d: string) {
  const [a, m, dia] = d.split('-').map(Number)
  return `${SEMANA[new Date(Date.UTC(a, m - 1, dia)).getUTCDay()]}, ${dia} ${MESES[m - 1]}`
}

type Outro = 'pendencia' | 'mercado' | 'peca' | 'diario'
const OUTROS: Outro[] = ['pendencia', 'mercado', 'peca', 'diario']
const REPETICOES = [['', 'Não repete'], ['FREQ=DAILY', 'Todo dia'], ['FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', 'Dias úteis'], ['FREQ=WEEKLY', 'Toda semana'], ['FREQ=MONTHLY', 'Todo mês'], ['FREQ=YEARLY', 'Todo ano']]
const LEMBRETES_TAREFA = [['', 'Na hora'], ['10', '10 min antes'], ['30', '30 min antes'], ['60', '1 hora antes'], ['1440', '1 dia antes']]
const LEMBRETES_EVENTO = [['', 'Padrão da agenda'], ['0', 'Na hora'], ['10', '10 min antes'], ['30', '30 min antes'], ['60', '1 hora antes'], ['1440', '1 dia antes']]

type Form = {
  tipo: 'evento' | 'tarefa'; titulo: string; data: string; hora: string; horaFim: string; diaTodo: boolean; diaFim: string
  prazo: string; importante: boolean; repeticao: string; lembrete: string; notas: string; anexo: string; vinculo: string
  lista: string; noGoogle: boolean; agenda: string; local: string; meet: boolean; convidados: string
}

function formDe(a: Abertura, agendas: Agenda[]): Form {
  const principal = agendas.find(x => x.principal && x.pode_editar)?.google_id ?? agendas.find(x => x.pode_editar)?.google_id ?? ''
  const vazio: Form = {
    tipo: a.tipo === 'evento' ? 'evento' : 'tarefa', titulo: a.titulo ?? '', data: a.data ?? '', hora: hhmm(a.hora ?? null), horaFim: a.hora != null ? hhmm(a.horaFim ?? a.hora + 60) : '',
    diaTodo: false, diaFim: '', prazo: '', importante: false, repeticao: '', lembrete: '', notas: '', anexo: '', vinculo: '',
    lista: a.lista ?? '', noGoogle: false, agenda: principal, local: '', meet: false, convidados: '',
  }
  const t = a.item?.tarefa, e = a.item?.evento
  if (t) return { ...vazio, tipo: 'tarefa', titulo: t.titulo, data: t.data ?? '', hora: t.hora?.slice(0, 5) ?? '', prazo: t.prazo ?? '', importante: t.importante,
    repeticao: t.repeticao ?? '', lembrete: t.lembrete_min?.toString() ?? '', notas: t.notas ?? '', anexo: t.anexo_url ?? '', vinculo: t.vinculo ?? '', lista: t.lista_id ?? '', noGoogle: t.no_google }
  if (e) {
    const i = e.inicio ? hojeSP(new Date(e.inicio)) : null, f = e.fim ? hojeSP(new Date(e.fim)) : null
    return { ...vazio, tipo: 'evento', titulo: e.titulo, agenda: e.agenda_id, local: e.local ?? '', notas: e.descricao ?? '', lembrete: e.lembrete_min?.toString() ?? '',
      diaTodo: !e.inicio, data: i?.data ?? e.dia_inicio ?? '', hora: hhmm(i?.minuto ?? null), horaFim: hhmm(f?.minuto ?? null),
      diaFim: e.dia_fim ? somarDias(e.dia_fim, -1) : '', convidados: (e.convidados ?? []).filter(c => !c.eu).map(c => c.email).join(', ') }
  }
  return vazio
}

function aplicarTexto(f: Form, r: Interpretado, listas: Lista[], tipoFixo: boolean, padrao?: Abertura): Form {
  const lista = r.lista ? listas.find(l => l.nome.toLowerCase().startsWith(r.lista!.toLowerCase()))?.id ?? f.lista : f.lista
  // Sem dia/hora no texto, vale o que veio de onde se abriu (o horário arrastado na Agenda, por exemplo).
  const hora = r.hora ?? (r.data ? null : padrao?.hora ?? null), fim = r.hora != null ? r.hora + 60 : hora != null ? padrao?.horaFim ?? hora + 60 : null
  return { ...f, tipo: tipoFixo ? f.tipo : r.tipo, titulo: r.titulo, data: r.data ?? padrao?.data ?? '', hora: hhmm(hora), horaFim: hhmm(fim),
    repeticao: r.repeticao ?? '', importante: r.importante, lista }
}

export function ProvedorItens({ avisar, children, ...base }: Base & { avisar: (t: string) => void; children: React.ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const [aberto, setAberto] = useState<Abertura | null>(null)
  const abrir = (a: Abertura = {}) => { setAberto(a); requestAnimationFrame(() => dlg.current?.showModal()) }
  const fechar = () => { dlg.current?.close() }
  return (
    <Contexto.Provider value={{ ...base, abrir, avisar }}>
      {children}
      <dialog className="criar item-dlg" ref={dlg} onClose={() => setAberto(null)} onClick={e => e.target === dlg.current && fechar()}>
        {aberto && <DialogoItem key={aberto.item?.chave ?? 'novo'} abertura={aberto} fechar={fechar} />}
      </dialog>
    </Contexto.Provider>
  )
}

function DialogoItem({ abertura, fechar }: { abertura: Abertura; fechar: () => void }) {
  const { listas, agendas, avisar, googleAgenda, contas, categorias, comodos } = useItens()
  const item = abertura.item
  const novo = !item
  const [f, setF] = useState<Form>(() => {
    const base = formDe(abertura, agendas)
    return abertura.texto ? aplicarTexto(base, interpretar(abertura.texto), listas, false) : base
  })
  const [texto, setTexto] = useState(abertura.texto ?? abertura.titulo ?? '')
  const [tipoFixo, setTipoFixo] = useState(Boolean(abertura.tipo))
  const [gasto, setGasto] = useState(!abertura.item && (abertura.tipo === 'gasto' || (!abertura.tipo && pareceGasto(abertura.texto ?? '', contas))))
  const [casa, setCasa] = useState<Outro | null>(OUTROS.includes(abertura.tipo as Outro) ? abertura.tipo as Outro : null)
  const [ocupado, iniciar] = useTransition()
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF(x => ({ ...x, [k]: v }))
  const evento = f.tipo === 'evento'
  const e = item?.evento
  const agendaAtual = agendas.find(a => a.google_id === f.agenda)
  // Só o organizador muda o evento; convidado só responde. Agenda só de leitura também não muda.
  const soLeitura = Boolean(e && ((agendaAtual && !agendaAtual.pode_editar) || e.organizador))
  const recorrente = Boolean(e?.serie_id)
  const cor = item?.cor ?? (evento ? agendaAtual?.cor : listas.find(l => l.id === f.lista)?.cor) ?? 'var(--hoje)'
  const editaveis = agendas.filter(a => a.pode_editar && a.ligada)
  const [convidadosAntes] = useState(f.convidados)

  const executar = (acao: () => Promise<{ erro?: string }>, ok: string) => iniciar(async () => {
    const r = await acao()
    if (r.erro) return avisar(r.erro)
    avisar(ok); fechar()
  })

  const salvar = (serie = false) => {
    if (!f.titulo.trim()) return avisar('Escreva um título')
    if (evento) {
      if (!googleAgenda || !f.agenda) return avisar('Conecte o Google Agenda para criar eventos')
      if (!f.data) return avisar('Escolha o dia do evento')
      const ini = f.diaTodo ? null : paraMin(f.hora) ?? 9 * 60
      const fim = paraMin(f.horaFim)
      executar(() => salvarEvento(f.agenda, {
        titulo: f.titulo, data: f.data, hora: ini, duracaoMin: ini == null ? 0 : fim != null && fim > ini ? fim - ini : 60,
        diaFim: f.diaTodo && f.diaFim > f.data ? f.diaFim : undefined, local: f.local, descricao: f.notas,
        repeticao: novo || serie || !recorrente ? f.repeticao || null : undefined, meet: f.meet && !e?.meet_url,
        lembreteMin: f.lembrete === '' ? null : Number(f.lembrete),
        convidados: f.convidados === convidadosAntes ? undefined : f.convidados.split(/[,;\s]+/).filter(x => x.includes('@')),
      }, e?.google_id, serie), novo ? `Evento criado: ${f.titulo}` : 'Evento salvo')
    } else {
      executar(() => salvarTarefa({
        id: item?.tarefa?.id, titulo: f.titulo, data: f.data || null, hora: f.data && f.hora ? f.hora : null, prazo: f.prazo || null,
        importante: f.importante, repeticao: f.data ? f.repeticao || null : null, lembrete_min: f.lembrete === '' ? null : Number(f.lembrete),
        notas: f.notas || null, anexo_url: f.anexo || null, vinculo: f.vinculo || null, lista_id: f.lista || null, no_google: f.noGoogle && Boolean(f.data),
      }), novo ? `Tarefa criada: ${f.titulo}` : 'Tarefa salva')
    }
  }
  const excluir = (serie = false) => {
    if (item?.tarefa) executar(() => apagarTarefa(item.tarefa!.id), 'Tarefa apagada')
    else if (e) executar(() => apagarEvento(e.agenda_id, e.google_id, serie), 'Evento apagado (também no Google)')
  }

  const linha = (rotulo: string, filho: React.ReactNode) => <label className="campo"><span className="rot">{rotulo}</span><span className="val">{filho}</span></label>
  const sel = (valor: string, opcoes: string[][], aoMudar: (v: string) => void) => (
    <select value={valor} onChange={x => aoMudar(x.target.value)} disabled={soLeitura}>
      {opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      {valor && !opcoes.some(([v]) => v === valor) && <option value={valor}>{descreverRepeticao(valor)}</option>}
    </select>
  )

  const segmentos = (
    <div className="segmentos seg-tipos">{(['evento', 'tarefa', 'gasto', 'pendencia', 'mercado', 'peca', 'diario'] as const).map(t => (
      <button type="button" key={t} aria-pressed={OUTROS.includes(t as Outro) ? casa === t : !casa && (t === 'gasto' ? gasto : !gasto && f.tipo === t)}
        onClick={() => { setCasa(OUTROS.includes(t as Outro) ? t as Outro : null); setGasto(t === 'gasto'); if (t === 'evento' || t === 'tarefa') set('tipo', t); setTipoFixo(true) }}>
        {{ evento: 'Evento', tarefa: 'Tarefa', gasto: 'Gasto', pendencia: 'Pendência', mercado: 'Mercado', peca: 'Peça', diario: 'Diário' }[t]}</button>))}
      {([['/pessoas', 'Pessoa'], ['/lugares', 'Lugar'], ['/wishlist', 'Wishlist'], ['/filmes', 'Filme/série'], ['/musica', 'Música'], ['/livros', 'Livro'], ['/jogos', 'Jogo']] as const).map(([href, nome]) => <Link key={href} className="seg-link" href={`${href}?novo=1`} onClick={fechar}>{nome}</Link>)}
      {([['/estudio/gravar?escrever=1', 'Ideia escrita'], ['/estudio?novo=1', 'Música nova'], ['/mural', 'Mural']] as const).map(([href, nome]) => <Link key={href} className="seg-link" href={href} onClick={fechar}>{nome}</Link>)}</div>
  )
  if (casa === 'pendencia') return <DialogoPendencia comodos={comodos} avisar={avisar} fechar={fechar} segmentos={segmentos} />
  if (casa === 'mercado') return <DialogoMercado avisar={avisar} fechar={fechar} segmentos={segmentos} textoInicial={texto} />
  if (casa === 'peca') return <EnviarFotos avisar={avisar} fechar={fechar} segmentos={segmentos} rascunhos={0} />
  if (casa === 'diario') return <DialogoDiario avisar={avisar} fechar={fechar} segmentos={segmentos} textoInicial={texto} />
  if (gasto) return <DialogoGasto texto={texto} contas={contas} categorias={categorias} avisar={avisar} fechar={fechar} segmentos={segmentos} />

  return (
    <form className="item-form" style={{ '--cor': cor } as React.CSSProperties} onSubmit={x => { x.preventDefault(); salvar() }}>
      <div className="dlg-topo">
        {novo
          ? segmentos
          : <span className="tipo-rotulo">{evento ? (agendaAtual?.nome ?? 'Evento') : 'Tarefa'}</span>}
        <button type="button" className="btn-icone" onClick={fechar} aria-label="Fechar"><X size={20} /></button>
      </div>

      {novo
        ? <input className="nl-grande" autoFocus placeholder='Escreva: "dentista sexta 15h"' value={texto}
            onChange={x => { setTexto(x.target.value); if (!tipoFixo && pareceGasto(x.target.value, contas)) setGasto(true); setF(v => aplicarTexto(v, interpretar(x.target.value), listas, tipoFixo, abertura)) }} />
        : <input className="nl-grande" value={f.titulo} onChange={x => set('titulo', x.target.value)} disabled={soLeitura} aria-label="Título" />}

      {novo && <Previa f={f} listas={listas} />}

      {e?.minha_resposta && (
        <div className="convite">
          <span><b>{e.organizador ?? 'Alguém'}</b> convidou você</span>
          <div className="segmentos">
            {([['accepted', 'Sim'], ['tentative', 'Talvez'], ['declined', 'Não']] as const).map(([v, n]) => (
              <button type="button" key={v} aria-pressed={e.minha_resposta === v} disabled={ocupado}
                onClick={() => executar(() => responderConvite(e.agenda_id, e.google_id, v), `Resposta enviada: ${n}`)}>{n}</button>))}
          </div>
        </div>
      )}

      <div className="campos">
        {novo && linha('Título', <input value={f.titulo} onChange={x => set('titulo', x.target.value)} placeholder="Título" />)}
        {evento && linha('Agenda', soLeitura ? <span>{agendaAtual?.nome}{e?.organizador ? ` · organizado por ${e.organizador}` : ' (só leitura)'}</span>
          : <select value={f.agenda} onChange={x => set('agenda', x.target.value)} disabled={!novo}>
              {editaveis.map(a => <option key={a.google_id} value={a.google_id}>{a.nome}</option>)}
            </select>)}
        {linha('Quando', <span className="quando">
          <input type="date" value={f.data} onChange={x => set('data', x.target.value)} disabled={soLeitura} />
          {!(evento && f.diaTodo) && <input type="time" value={f.hora} onChange={x => set('hora', x.target.value)} disabled={soLeitura || !f.data} />}
          {evento && !f.diaTodo && <>até<input type="time" value={f.horaFim} onChange={x => set('horaFim', x.target.value)} disabled={soLeitura} /></>}
          {evento && f.diaTodo && <>até<input type="date" value={f.diaFim} min={f.data} onChange={x => set('diaFim', x.target.value)} disabled={soLeitura} /></>}
          {!evento && f.data && <button type="button" className="limpar" onClick={() => setF(v => ({ ...v, data: '', hora: '' }))}>Sem data</button>}
        </span>)}
        {evento && linha('Dia inteiro', <input type="checkbox" checked={f.diaTodo} onChange={x => set('diaTodo', x.target.checked)} disabled={soLeitura} />)}
        {!evento && linha('Prazo', <input type="date" value={f.prazo} onChange={x => set('prazo', x.target.value)} />)}
        {!evento && linha('Prioridade', <button type="button" className={`estrela-btn${f.importante ? ' ligada' : ''}`} onClick={() => set('importante', !f.importante)}>
          <Star size={16} />{f.importante ? 'Importante' : 'Normal'}</button>)}
        {!evento && linha('Lista', <select value={f.lista} onChange={x => set('lista', x.target.value)}>
          <option value="">Sem lista</option>{listas.map(l => <option key={l.id} value={l.id}>{l.nome}</option>)}</select>)}
        {evento && linha('Local', <input value={f.local} onChange={x => set('local', x.target.value)} placeholder="Adicionar" disabled={soLeitura} />)}
        {evento && linha('Meet', e?.meet_url ? <a href={e.meet_url} target="_blank" rel="noreferrer">{e.meet_url.replace('https://', '')}</a>
          : <input type="checkbox" checked={f.meet} onChange={x => set('meet', x.target.checked)} disabled={soLeitura} />)}
        {evento && linha('Convidados', <input value={f.convidados} onChange={x => set('convidados', x.target.value)} placeholder="e-mails, separados por vírgula" disabled={soLeitura} />)}
        {linha('Repetição', recorrente && !novo ? <span>Faz parte de uma série</span> : sel(f.repeticao, REPETICOES, v => set('repeticao', v)))}
        {linha('Lembrete', sel(f.lembrete, evento ? LEMBRETES_EVENTO : LEMBRETES_TAREFA, v => set('lembrete', v)))}
        {linha(evento ? 'Descrição' : 'Notas', <textarea rows={2} value={f.notas} onChange={x => set('notas', x.target.value)} placeholder="Adicionar" disabled={soLeitura} />)}
        {!evento && linha('Anexo', <input type="url" value={f.anexo} onChange={x => set('anexo', x.target.value)} placeholder="Link (Drive, site, arquivo)" />)}
        {!evento && linha('Pessoa ou lugar', <input value={f.vinculo} onChange={x => set('vinculo', x.target.value)} placeholder="Adicionar" />)}
        {!evento && googleAgenda && linha('No Google', <input type="checkbox" checked={f.noGoogle} disabled={!f.data} onChange={x => set('noGoogle', x.target.checked)} />)}
        {e?.convidados && e.convidados.length > 0 && <div className="convidados">{e.convidados.map(c => <span key={c.email}>{c.nome ?? c.email}<small>{RESPOSTAS[c.resposta ?? ''] ?? ''}</small></span>)}</div>}
        {e?.link && <a className="no-google" href={e.link} target="_blank" rel="noreferrer">Abrir no Google Agenda</a>}
      </div>

      <div className="dlg-rodape">
        {!novo && !soLeitura && (recorrente
          ? <><button type="button" className="botao secundario" disabled={ocupado} onClick={() => excluir(false)}><Trash2 size={17} />Apagar este</button>
              <button type="button" className="botao secundario" disabled={ocupado} onClick={() => excluir(true)}>Apagar todos</button></>
          : <button type="button" className="botao secundario" disabled={ocupado} onClick={() => excluir()}><Trash2 size={17} />Apagar</button>)}
        {item?.tarefa && <button type="button" className="botao secundario" disabled={ocupado}
          onClick={() => executar(() => concluirTarefa(item.tarefa!.id, !item.tarefa!.concluida_em), item.tarefa!.concluida_em ? 'Tarefa reaberta' : 'Concluída')}>
          <IconeCheck size={17} />{item.tarefa.concluida_em ? 'Reabrir' : 'Concluir'}</button>}
        {!soLeitura && (recorrente && !novo
          ? <><button type="button" className="botao secundario" disabled={ocupado} onClick={() => salvar(false)}>Salvar este</button>
              <button type="button" className="botao" disabled={ocupado} onClick={() => salvar(true)}>Salvar todos</button></>
          : <button className="botao" disabled={ocupado}>{ocupado ? 'Salvando…' : novo ? 'Criar' : 'Salvar'}</button>)}
      </div>
    </form>
  )
}

const RESPOSTAS: Record<string, string> = { accepted: 'vai', declined: 'não vai', tentative: 'talvez', needsAction: 'sem resposta' }

function Previa({ f, listas }: { f: Form; listas: Lista[] }) {
  if (!f.titulo && !f.data) return <p className="nl-previa dica">Data, hora, &quot;toda segunda&quot;, &quot;!&quot; para importante e &quot;#lista&quot; são reconhecidos.</p>
  const hoje = hojeSP().data
  const dia = !f.data ? null : f.data === hoje ? `Hoje, ${diaCurto(f.data).split(', ')[1]}` : f.data === somarDias(hoje, 1) ? `Amanhã, ${diaCurto(f.data).split(', ')[1]}` : diaCurto(f.data)
  const chips = [f.tipo === 'evento' ? 'Evento' : 'Tarefa', f.titulo || 'Sem título', dia, f.hora && (f.tipo === 'evento' ? `${f.hora}–${f.horaFim}` : f.hora),
    f.repeticao && descreverRepeticao(f.repeticao), f.importante && 'Importante', f.lista && listas.find(l => l.id === f.lista)?.nome].filter(Boolean) as string[]
  return <div className="nl-previa">{chips.map((c, i) => <span key={i} className="chip">{c}</span>)}<span className="fuso">Horário de Brasília</span></div>
}

/** Caixinha de concluir tarefa, com resposta imediata na tela. */
export function Caixinha({ tarefa }: { tarefa: Tarefa }) {
  const { avisar } = useItens()
  const [feita, setFeita] = useState(Boolean(tarefa.concluida_em))
  const [, iniciar] = useTransition()
  useEffect(() => setFeita(Boolean(tarefa.concluida_em)), [tarefa.concluida_em])
  return (
    <button type="button" className={`check${feita ? ' feita' : ''}`} aria-label={feita ? 'Reabrir' : 'Concluir'} aria-pressed={feita}
      onClick={x => {
        x.stopPropagation()
        setFeita(!feita)
        iniciar(async () => {
          const r = await concluirTarefa(tarefa.id, !feita)
          if (r.erro) { setFeita(feita); avisar(r.erro) } else if (!feita) avisar(`Concluída: ${tarefa.titulo}${tarefa.repeticao ? ' · próxima criada' : ''}`)
        })
      }}><IconeCheck size={14} strokeWidth={3.5} /></button>
  )
}
