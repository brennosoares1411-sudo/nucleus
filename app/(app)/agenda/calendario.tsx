'use client'
// Agenda (tela inicial): o Google Agenda dentro do Nucleus. Eventos do Google, tarefas e as camadas dos outros módulos.
// Trocar de visão ou andar dentro do mês carregado não volta ao servidor; fora dele, a página carrega o novo período.
import './agenda.css'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CirclePlus, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSun,
  Keyboard, ListTodo, Menu, Plus, Search, Settings, Shirt, Snowflake, Star, Sun, Ticket, Trash2, X,
} from 'lucide-react'
import { CORES_CAMADA, itemDeTarefa, minutos, type Agenda, type Item, type Tarefa } from '@/lib/agenda'
import { DIAS_PROG, domingo, nDias, passo, precisa, VISOES, type Visao } from '@/lib/agenda-vista'
import { diaDaSemana, hojeSP, somarDias } from '@/lib/linguagem'
import { tempoTexto, type DiaPrevisao } from '@/lib/clima'
import type { Clima } from '@/lib/guarda-roupa'
import { useItens } from '../itens'
import {
  apagarEvento, apagarLista, apagarTarefa, concluirTarefa, ligarAgenda, moverEvento, moverTarefa, responderConvite, salvarEvento, salvarLista,
  salvarPreferencia, salvarTarefa, sincronizar,
} from '../acoes'
import { buscarRegistros } from '../acoes-busca'
import { Grade, Mes, Prog, type Comum } from './vistas'
import { Detalhe, Pop, Rapido, type Novo } from './pop'
import { Ajustes } from './ajustes'
import { FaixaAvisoCorreio, FaixaCorreio, useCorreio } from './correio'
import { cap, camadaDe, dadosDe, diasEntre, dn, hm, longo, MES, NOME_CAMADA, ret, SEML, type Ret } from './util'

type Props = {
  visao: Visao | null; foco: string; hoje: string; de: string; ate: string; itens: Item[]
  atrasadas: Tarefa[]; semData: Tarefa[]; feitas: Tarefa[]
  agendas: Agenda[]; camadas: Record<string, boolean>; avisos: Record<string, boolean>
  pessoas: { id: string; nome: string; aniversario: string }[]
  clima: Clima | null; previsao: Record<string, DiaPrevisao>; look: { usado: boolean; nomes: string[] } | null
  vr?: Vr | null
  google: { conectado: boolean; erro: string | null; retorno: string | null }
}

type Vr = { saldo: number; porDia: number; dias: number; recarga: string }
const brlVr = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: v < 100 ? 2 : 0 })

/** VR do dia como um tíquete: quanto dá para usar hoje; o canhoto mostra o saldo e os dias até a recarga. */
function VrDia({ vr, curto }: { vr: Vr; curto?: boolean }) {
  const acabou = vr.saldo <= 0
  return (
    <Link href="/financas" className={`g-vr${curto ? ' curto' : ''}${acabou ? ' acabou' : ''}`} title={`Saldo do VR ${brlVr(vr.saldo)} · recarga em ${vr.recarga.slice(8, 10)}/${vr.recarga.slice(5, 7)}`}>
      <Ticket size={curto ? 14 : 18} />
      <span className="g-vr-v"><small>VR hoje</small><b>{acabou ? 'acabou' : brlVr(vr.porDia)}</b></span>
      {!curto && <span className="g-vr-c"><b>{brlVr(Math.max(0, vr.saldo))}</b><small>{vr.dias} {vr.dias === 1 ? 'dia' : 'dias'} até a recarga</small></span>}
    </Link>
  )
}

type Mudanca = { data: string; ini: number | null; fim: number | null }
type Otim = { mover: Record<string, Mudanca>; feita: Record<string, boolean>; some: Record<string, true>; estrela: Record<string, boolean>; novos: Item[] }
const OTIM: Otim = { mover: {}, feita: {}, some: {}, estrela: {}, novos: [] }
type PopAberto = { tipo: 'det'; i: Item; ancora: Ret } | ({ tipo: 'novo'; ancora: Ret } & Novo)
type Toast = { texto: string; desfazer?: () => void; n: number }

const NOMES_VISAO: Record<Visao, string> = { dia: 'Dia', '4dias': '4 dias', semana: 'Semana', mes: 'Mês', prog: 'Programação' }
const TECLA_VISAO: Record<Visao, string> = { dia: 'D', '4dias': 'X', semana: 'W', mes: 'M', prog: 'A' }
const CAMADAS = ['tarefas', 'aniversarios', 'treino', 'contas', 'casa', 'refeicoes', 'bilheteria', 'estudos', 'estudio'] as const
const CORES_LISTA = ['#3f51b5', '#039be5', '#33b679', '#f6bf26', '#f4511e', '#8e24aa', '#e67c73', '#616161']
const ATALHOS = [['C', 'Criar evento'], ['T', 'Ir para hoje'], ['D', 'Dia'], ['X', '4 dias'], ['W', 'Semana'], ['M', 'Mês'], ['A', 'Programação'],
  ['J ou N', 'Próximo período'], ['K ou P', 'Período anterior'], ['/', 'Pesquisar'], ['E', 'Editar o item aberto'], ['Delete', 'Apagar o item aberto'],
  ['Esc', 'Fechar'], ['?', 'Esta lista'], ['Ctrl K', 'Buscar no Nucleus inteiro']]
const sem = <T,>(o: Record<string, T>, k: string) => { const c = { ...o }; delete c[k]; return c }
const provisorio = (i: Item) => i.chave.startsWith('novo:')

function useAgora() {
  const [agora, setAgora] = useState<{ data: string; minuto: number } | null>(null)
  useEffect(() => { const f = () => setAgora(hojeSP()); f(); const t = setInterval(f, 60_000); return () => clearInterval(t) }, [])
  return agora
}

function IconeTempo({ codigo }: { codigo: number }) {
  const I = codigo === 0 ? Sun : codigo <= 2 ? CloudSun : codigo === 3 ? Cloud : codigo <= 48 ? CloudFog : codigo <= 57 ? CloudDrizzle
    : codigo <= 67 ? CloudRain : codigo <= 77 ? Snowflake : codigo <= 82 ? CloudRain : CloudLightning
  return <I size={34} />
}

export function Calendario(p: Props) {
  const router = useRouter()
  const { abrir, avisar, listas } = useItens()
  const [carregando, iniciar] = useTransition()
  const agora = useAgora()
  const rolagem = useRef<number | null>(null)
  const campoBusca = useRef<HTMLInputElement>(null)
  const toque = useRef<{ x: number; y: number } | null>(null)

  const [celular, setCelular] = useState(false)
  // Perto do almoço (10h às 15h), o VR do dia aparece também na barra do celular.
  const [almoco, setAlmoco] = useState(false)
  useEffect(() => { const ver = () => { const m = hojeSP().minuto; setAlmoco(m >= 600 && m < 900) }; ver(); const i = setInterval(ver, 60_000); return () => clearInterval(i) }, [])
  const [nav, setNav] = useState<{ foco: string; visao: Visao }>({ foco: p.foco, visao: p.visao ?? 'semana' })
  const [mini, setMini] = useState(p.foco.slice(0, 7))
  const [esq, setEsq] = useState(false) // fechado até saber o tamanho da tela: no celular nunca abre sozinho
  const [tarefasAbertas, setTarefasAbertas] = useState(false)
  const [menu, setMenu] = useState<'vis' | 'criar' | null>(null)
  const [dlg, setDlg] = useState<'atalhos' | 'ajustes' | null>(null)
  const [pop, setPop] = useState<PopAberto | null>(null)
  const [busca, setBusca] = useState<string | null>(null)
  const [achados, setAchados] = useState<Item[]>([])
  const [toast, setToast] = useState<Toast | null>(null)
  const [otim, setOtim] = useState<Otim>(OTIM)
  const [forcadas, setForcadas] = useState<Record<string, boolean>>({})
  const [listaSel, setListaSel] = useState('')
  const [novaLista, setNovaLista] = useState<string | null>(null)

  // Tamanho da tela, preferências do aparelho e a visão de quando abriu sem ?v.
  useEffect(() => {
    const mq = matchMedia('(max-width: 700px)')
    const f = () => setCelular(mq.matches); f(); mq.addEventListener('change', f)
    const salva = localStorage.getItem('agenda-visao') as Visao | null
    if (!p.visao) setNav(n => ({ ...n, visao: mq.matches ? (salva && salva !== 'semana' ? salva : 'dia') : salva && VISOES.includes(salva) ? salva : 'semana' }))
    if (mq.matches) { setEsq(false); setTarefasAbertas(false) }
    else { setEsq(localStorage.getItem('agenda-esq') !== '0'); setTarefasAbertas(localStorage.getItem('agenda-tarefas') !== '0') }
    return () => mq.removeEventListener('change', f)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // O servidor trouxe outro período (navegação para fora do que estava carregado).
  useEffect(() => { setNav(n => ({ foco: p.foco, visao: p.visao ?? n.visao })); setMini(p.foco.slice(0, 7)) }, [p.foco, p.visao])
  // Ao abrir: traz o que mudou no Google (no máximo a cada 2 min).
  useEffect(() => { if (p.google.conectado) iniciar(async () => { await sincronizar() }) }, [p.google.conectado])
  useEffect(() => {
    if (p.google.retorno === 'ok') avisar('Google Agenda conectado')
    if (p.google.retorno === 'erro') avisar('Não deu para conectar o Google Agenda; tente de novo')
  }, [p.google.retorno, avisar])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t) }, [toast])
  const abrindoBusca = busca === ''
  useEffect(() => { if (abrindoBusca) campoBusca.current?.focus() }, [abrindoBusca])

  const { foco, visao } = nav
  const n = nDias(visao, celular)
  const inicio = visao === 'semana' ? domingo(foco) : foco
  const dias = Array.from({ length: n }, (_, k) => somarDias(inicio, k))
  const fecharPop = useCallback(() => setPop(null), [])
  const aviso = (texto: string, desfazer?: () => void) => setToast({ texto, desfazer, n: Date.now() })

  const ir = (d: string, v: Visao = visao) => {
    setPop(null); setMenu(null)
    if (celular) setEsq(false)
    localStorage.setItem('agenda-visao', v)
    const url = `/?d=${d}&v=${v}`
    const [a, b] = precisa(v, d, celular)
    if (a >= p.de && b <= p.ate) { setNav({ foco: d, visao: v }); setMini(d.slice(0, 7)); history.replaceState(null, '', url) }
    else iniciar(() => router.push(url, { scroll: false }))
  }

  // ---------- o que aparece ----------
  const ligada = (k: string) => k in forcadas ? forcadas[k]
    : k.startsWith('g:') ? p.agendas.find(a => a.google_id === k.slice(2))?.ligada ?? true
    : k === 'aniversarios' ? Boolean(p.camadas.aniversarios) : p.camadas[k] !== false
  const comOtim = useCallback((i: Item): Item => {
    let x = i
    const m = otim.mover[i.chave]
    if (m) x = { ...x, ...m }
    const t = x.tarefa
    if (t && (t.id in otim.feita || t.id in otim.estrela)) x = { ...x, tarefa: { ...t,
      concluida_em: t.id in otim.feita ? (otim.feita[t.id] ? 'agora' : null) : t.concluida_em, importante: otim.estrela[t.id] ?? t.importante } }
    return x
  }, [otim])
  const todos = useMemo(() => [...p.itens.filter(i => !otim.some[i.chave]), ...otim.novos.filter(i => i.data)].map(comOtim), [p.itens, otim, comOtim])
  const visiveis = todos.filter(i => ligada(camadaDe(i)))

  const daLista = (t: Tarefa) => !listaSel || t.lista_id === listaSel
  const painel = (l: Tarefa[]) => l.filter(t => !otim.some[`t:${t.id}`]).map(t => comOtim(itemDeTarefa(t, listas)))
  const novosSemData = otim.novos.filter(i => i.tarefa && !i.data).map(comOtim)
  const doPainel = [...novosSemData, ...painel(p.atrasadas), ...painel(p.semData), ...painel(p.feitas)]
  const abertas = (l: Item[]) => l.filter(i => !i.tarefa!.concluida_em && daLista(i.tarefa!))
  const atrasadas = abertas(painel(p.atrasadas))
  const semData = abertas([...novosSemData, ...painel(p.semData)])
  const feitas = doPainel.filter(i => i.tarefa!.concluida_em && daLista(i.tarefa!))

  const agendaDe = (i: Item) => i.evento ? p.agendas.find(a => a.google_id === i.evento!.agenda_id) : undefined
  const editavel = (i: Item) => !provisorio(i) && (Boolean(i.tarefa) || Boolean(i.evento && agendaDe(i)?.pode_editar && !i.evento.organizador))
  const principal = p.agendas.find(a => a.principal && a.pode_editar) ?? p.agendas.find(a => a.pode_editar && a.ligada)

  // ---------- ações (a tela muda na hora; o servidor confirma) ----------
  const executar = (mudar: (o: Otim) => Otim, voltar: (o: Otim) => Otim, acao: () => Promise<{ erro?: string }>, ok?: string, desfazer?: () => void) => {
    setOtim(mudar)
    iniciar(async () => {
      const r = await acao()
      setOtim(voltar)
      if (r.erro) aviso(r.erro)
      else if (ok) aviso(ok, desfazer)
    })
  }

  const concluir = (t: Tarefa) => {
    const v = !(t.id in otim.feita ? otim.feita[t.id] : t.concluida_em)
    setPop(null)
    executar(o => ({ ...o, feita: { ...o.feita, [t.id]: v } }), o => ({ ...o, feita: sem(o.feita, t.id) }), () => concluirTarefa(t.id, v),
      v ? `Concluída: ${t.titulo}${t.repeticao ? ' · próxima criada' : ''}` : 'Tarefa reaberta', () => concluir({ ...t, concluida_em: v ? 'agora' : null }))
  }
  const estrela = (t: Tarefa) => {
    const v = !(otim.estrela[t.id] ?? t.importante)
    executar(o => ({ ...o, estrela: { ...o.estrela, [t.id]: v } }), o => ({ ...o, estrela: sem(o.estrela, t.id) }), () => salvarTarefa({ id: t.id, ...dadosDe(t), importante: v }))
  }
  const moverT = (t: Tarefa, data: string | null, ini: number | null) => {
    const chave = `t:${t.id}`, hora = data && ini != null ? hm(ini) : null
    const novo = itemDeTarefa({ ...t, data, hora }, listas)
    executar(o => ({ ...o, some: { ...o.some, [chave]: true }, novos: [...o.novos.filter(x => x.chave !== chave), novo] }),
      o => ({ ...o, some: sem(o.some, chave), novos: o.novos.filter(x => x !== novo) }),
      () => moverTarefa(t.id, data, hora),
      data ? `Tarefa marcada para ${longo(data).toLowerCase()}${hora ? `, ${hora}` : ''}` : 'Tarefa sem data', () => moverT({ ...t, data, hora }, t.data, minutos(t.hora)))
  }
  const moverE = (i: Item, data: string, ini: number | null, fim: number | null) => {
    const e = i.evento!
    if (!editavel(i)) return aviso(e.organizador ? `Só quem organizou (${e.organizador}) muda este evento` : 'Esta agenda é só de leitura')
    // Dia inteiro com vários dias anda inteiro: o dia arrastado leva o começo junto.
    const span = !e.inicio && e.dia_inicio && e.dia_fim ? diasEntre(e.dia_inicio, e.dia_fim) - 1 : 0
    const comeco = ini == null && e.dia_inicio && !e.inicio ? somarDias(e.dia_inicio, diasEntre(i.data, data)) : data
    const dur = ini == null ? 0 : (fim ?? ini + 60) - ini
    const m: Mudanca = { data, ini, fim: ini == null ? null : ini + dur }
    const esticou = i.data === data && i.ini === ini
    executar(o => ({ ...o, mover: { ...o.mover, [i.chave]: m } }), o => ({ ...o, mover: sem(o.mover, i.chave) }),
      () => moverEvento(e.agenda_id, e.google_id, comeco, ini, dur, ini == null ? somarDias(comeco, span) : undefined),
      ini == null ? `Evento movido para ${longo(data).toLowerCase()}` : esticou ? `Agora termina às ${hm(ini + dur)}` : `Evento movido para ${longo(data).toLowerCase()}, ${hm(ini)}`,
      () => moverE({ ...i, ...m }, i.data, i.ini, i.fim))
  }
  const mover = (i: Item, data: string, ini: number | null, fim: number | null) => {
    if (i.data === data && i.ini === ini && i.fim === fim) return
    if (i.tarefa) moverT(i.tarefa, data, ini)
    else if (i.evento) moverE(i, data, ini, fim)
  }
  const soltar = (chave: string, data: string, ini: number | null | undefined) => {
    const i = [...todos, ...doPainel].find(x => x.chave === chave)
    if (!i || provisorio(i)) return
    if (ini === undefined) return mover(i, data, i.ini, i.fim) // no mês: mantém a hora
    mover(i, data, ini, ini == null ? null : i.ini != null && i.fim != null ? ini + (i.fim - i.ini) : ini + 60)
  }

  const apagar = (i: Item) => {
    setPop(null)
    if (i.tarefa) {
      const t = i.tarefa
      return executar(o => ({ ...o, some: { ...o.some, [i.chave]: true } }), o => ({ ...o, some: sem(o.some, i.chave) }), () => apagarTarefa(t.id), 'Tarefa apagada',
        () => iniciar(async () => { const r = await salvarTarefa(dadosDe(t)); aviso(r.erro ?? 'Tarefa de volta') }))
    }
    const e = i.evento
    if (!e) return
    if (e.serie_id) return abrir({ item: i }) // "este ou todos?" fica no diálogo completo
    executar(o => ({ ...o, some: { ...o.some, [i.chave]: true } }), o => ({ ...o, some: sem(o.some, i.chave) }), () => apagarEvento(e.agenda_id, e.google_id, false), 'Evento apagado (também no Google)')
  }
  const duplicar = (i: Item) => {
    setPop(null)
    if (i.tarefa) return iniciar(async () => { const r = await salvarTarefa({ ...dadosDe(i.tarefa!), titulo: `${i.titulo} (cópia)` }); aviso(r.erro ?? 'Tarefa duplicada') })
    const e = i.evento
    if (!e) return
    const span = e.dia_inicio && e.dia_fim ? diasEntre(e.dia_inicio, e.dia_fim) - 1 : 0
    iniciar(async () => {
      const r = await salvarEvento(principal?.google_id ?? e.agenda_id, {
        titulo: `${e.titulo} (cópia)`, data: e.dia_inicio ?? i.data, hora: i.ini, duracaoMin: i.ini == null ? 0 : (i.fim ?? i.ini + 60) - i.ini,
        diaFim: span > 0 ? somarDias(e.dia_inicio!, span) : undefined, local: e.local, descricao: e.descricao })
      aviso(r.erro ?? 'Evento duplicado')
    })
  }
  const responder = (i: Item, r: 'accepted' | 'tentative' | 'declined') => {
    const e = i.evento!
    setPop(null)
    iniciar(async () => { const x = await responderConvite(e.agenda_id, e.google_id, r); aviso(x.erro ?? 'Resposta enviada a quem organizou') })
  }

  const tarefaNova = (titulo: string, data: string | null, ini: number | null, lista: string | null): Tarefa => ({
    id: `novo:${Date.now()}`, titulo, data, hora: data && ini != null ? hm(ini) : null, prazo: null, importante: false, repeticao: null, lembrete_min: null,
    notas: null, anexo_url: null, vinculo: null, lista_id: lista, concluida_em: null, no_google: false })
  const criar = (nv: Novo, d: { titulo: string; local: string; convidados: string[]; lista: string }) => {
    const titulo = d.titulo.trim() || '(Sem título)'
    setPop(null)
    if (nv.quer === 'tarefa') {
      const t = tarefaNova(titulo, nv.data, nv.ini, d.lista || null), item = { ...itemDeTarefa(t, listas), chave: t.id }
      return executar(o => ({ ...o, novos: [...o.novos, item] }), o => ({ ...o, novos: o.novos.filter(x => x !== item) }), () => salvarTarefa(dadosDe(t)), `Tarefa criada: ${titulo}`)
    }
    if (!principal) return aviso('Conecte o Google Agenda para criar eventos')
    const fim = nv.ini == null ? null : nv.fim ?? nv.ini + 60
    const item: Item = { chave: `novo:${Date.now()}`, tipo: 'evento', titulo, data: nv.data, ini: nv.ini, fim, cor: principal.cor }
    executar(o => ({ ...o, novos: [...o.novos, item] }), o => ({ ...o, novos: o.novos.filter(x => x !== item) }),
      () => salvarEvento(principal.google_id, { titulo, data: nv.data, hora: nv.ini, duracaoMin: nv.ini == null || fim == null ? 0 : fim - nv.ini, local: d.local || null, convidados: d.convidados }),
      `Evento criado: ${titulo}`)
  }
  const novaTarefa = (titulo: string) => {
    const t = tarefaNova(titulo, null, null, listaSel || null), item = { ...itemDeTarefa(t, listas), chave: t.id }
    executar(o => ({ ...o, novos: [item, ...o.novos] }), o => ({ ...o, novos: o.novos.filter(x => x !== item) }), () => salvarTarefa(dadosDe(t)))
  }

  const ligar = (k: string, v: boolean) => {
    setForcadas(f => ({ ...f, [k]: v }))
    iniciar(async () => {
      const r = k.startsWith('g:') ? await ligarAgenda(k.slice(2), v) : await salvarPreferencia('camadas', { ...p.camadas, [k]: v })
      if (r.erro) { aviso(r.erro); setForcadas(f => sem(f, k)) }
    })
  }

  // ---------- pesquisa: o que está carregado + eventos e tarefas de qualquer data ----------
  useEffect(() => {
    const q = (busca ?? '').trim()
    if (q.length < 2) { setAchados([]); return }
    let vale = true
    const t = setTimeout(() => buscarRegistros(q).then(r => {
      if (vale) setAchados(r.flatMap((x, k): Item[] => x.tipo === 'tarefa' && x.tarefa.data ? [itemDeTarefa(x.tarefa, listas)]
        : x.tipo === 'evento' ? [{ chave: `busca:${k}`, tipo: 'evento', titulo: x.titulo, data: x.data, ini: null, fim: null, cor: '#039be5' }] : []))
    }).catch(() => null), 250)
    return () => { vale = false; clearTimeout(t) }
  }, [busca, listas])
  const resultados = useMemo(() => {
    const q = (busca ?? '').trim().toLowerCase()
    if (q.length < 2) return []
    const locais = todos.filter(i => i.titulo.toLowerCase().includes(q))
    const vistos = new Set(locais.map(i => `${i.titulo}|${i.data}`))
    return [...locais, ...achados.filter(i => !vistos.has(`${i.titulo}|${i.data}`) && !locais.some(l => l.chave === i.chave))]
  }, [busca, todos, achados])

  // ---------- abrir e criar ----------
  const abrirItem = (i: Item, el: Element) => {
    if (i.chave.startsWith('busca:')) { setBusca(null); return ir(i.data, 'dia') }
    if (provisorio(i)) return
    setMenu(null)
    setPop({ tipo: 'det', i, ancora: ret(el) })
  }
  const novoEm = (data: string, ini: number | null, fim: number | null, ancora: Ret) => {
    setMenu(null)
    setPop({ tipo: 'novo', data, ini, fim, quer: 'evento', ancora })
  }
  const criarCompleto = (tipo: 'evento' | 'tarefa') => {
    setMenu(null); setPop(null)
    if (celular) setEsq(false)
    const d = dias.includes(p.hoje) || visao === 'mes' && foco.slice(0, 7) === p.hoje.slice(0, 7) ? p.hoje : foco
    abrir(tipo === 'evento' ? { tipo, data: d, hora: 10 * 60 } : { tipo, data: d, lista: listaSel || undefined })
  }
  // Correio do Gmail do período visível (dias da grade ou as 6 semanas do mês); programação e busca não pedem.
  const iniMes = somarDias(`${foco.slice(0, 7)}-01`, -diaDaSemana(`${foco.slice(0, 7)}-01`))
  const { correio, aviso: avisoCorreio } = useCorreio(busca !== null || visao === 'prog' ? null : visao === 'mes' ? iniMes : dias[0], busca !== null || visao === 'prog' ? null : visao === 'mes' ? somarDias(iniMes, 41) : dias[dias.length - 1])
  const comum: Comum = {
    correio: correio?.porDia,
    hoje: p.hoje, agora, sel: pop?.tipo === 'det' ? pop.i.chave : null, podeMover: editavel, aoAbrir: abrirItem, aoDia: d => ir(d, 'dia'),
    aoSoltar: soltar, aoConcluir: concluir, aoNovoDiaTodo: (d, el) => novoEm(d, null, null, ret(el)),
  }

  // ---------- atalhos do teclado (como no Google) ----------
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {})
  teclas.current = e => {
    const alvo = e.target as HTMLElement
    if (e.key === 'Escape') { setPop(null); setMenu(null); setDlg(null); if (busca !== null) setBusca(null); return }
    if (/INPUT|TEXTAREA|SELECT/.test(alvo.tagName) || alvo.isContentEditable || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    const k = e.key.toLowerCase()
    const v = VISOES.find(x => TECLA_VISAO[x].toLowerCase() === k)
    if (v) return ir(foco, v)
    if (k === 't') return ir(p.hoje)
    if (k === 'j' || k === 'n') return ir(passo(visao, foco, 1, celular))
    if (k === 'k' || k === 'p') return ir(passo(visao, foco, -1, celular))
    if (k === 'c') { e.preventDefault(); return criarCompleto('evento') }
    if (k === '/') { e.preventDefault(); return setBusca('') }
    if (k === '?') return setDlg('atalhos')
    if (pop?.tipo === 'det' && editavel(pop.i)) {
      if (k === 'e') { setPop(null); return abrir({ item: pop.i }) }
      if (e.key === 'Delete' || e.key === 'Backspace') return apagar(pop.i)
    }
  }
  useEffect(() => { const f = (e: KeyboardEvent) => teclas.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])

  // ---------- textos ----------
  const anoDif = foco.slice(0, 4) !== p.hoje.slice(0, 4)
  const titulo = (() => {
    const m = Number(foco.slice(5, 7))
    if (celular) return cap(MES[m - 1]) + (anoDif ? ` ${foco.slice(0, 4)}` : '')
    if (visao === 'mes' || visao === 'prog') return `${cap(MES[m - 1])} de ${foco.slice(0, 4)}`
    if (visao === 'dia') return longo(foco) + (anoDif ? ` de ${foco.slice(0, 4)}` : '')
    const f = dias.at(-1)!, mi = Number(inicio.slice(5, 7)), mf = Number(f.slice(5, 7))
    return mi === mf ? `${cap(MES[mi - 1])} de ${foco.slice(0, 4)}` : `${cap(MES[mi - 1].slice(0, 3))} – ${MES[mf - 1].slice(0, 3)} de ${f.slice(0, 4)}`
  })()
  const tempo = (d: string) => {
    const c = d === p.hoje && p.clima ? p.clima : p.previsao[d]
    if (!c) return ''
    return `${c.max}°${c.chuva >= 50 ? ` · chuva${d === p.hoje && p.clima?.chuvaHora ? ` ${p.clima.chuvaHora}` : ''}` : ''}`
  }
  const nomeVisao = (v: Visao) => v === '4dias' && celular ? '3 dias' : NOMES_VISAO[v]
  const lembrar = (k: string, v: boolean) => { if (!celular) localStorage.setItem(k, v ? '1' : '0') }
  const nomeLista = (id: string | null) => listas.find(l => l.id === id)?.nome

  // ---------- mini calendário ----------
  const miniIni = domingo(`${mini}-01`)
  const [faixaDe, faixaAte] = visao === 'semana' || visao === '4dias' ? [inicio, dias.at(-1)!] : ['', '']
  const outroMini = (k: number) => { const t = Number(mini.slice(0, 4)) * 12 + Number(mini.slice(5, 7)) - 1 + k; setMini(`${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`) }

  const temp = pop?.tipo === 'novo' && pop.ini != null ? { data: pop.data, ini: pop.ini, fim: pop.quer === 'tarefa' ? pop.ini + 30 : pop.fim ?? pop.ini + 60 } : null
  const vista = busca !== null
    ? busca.trim().length < 2 ? <div className="g-vazio">Escreva pelo menos 2 letras. A pesquisa olha eventos e tarefas de qualquer data.</div>
      : <Prog itens={resultados} vazio={`Nada encontrado para “${busca.trim()}”.`} c={comum} />
    : visao === 'mes' ? <Mes foco={foco} itens={visiveis} celular={celular} c={comum} />
    : visao === 'prog' ? <Prog itens={visiveis.filter(i => i.data >= foco && i.data <= somarDias(foco, DIAS_PROG))} vazio="Nada marcado nos próximos 45 dias." c={comum} />
    : <Grade key={`${visao}-${n}`} {...comum} dias={dias} itens={visiveis} temp={temp} tempo={tempo} popAberto={pop !== null} rolagem={rolagem}
        aoFecharPop={fecharPop} aoCriar={novoEm} aoMover={(i, d, ini, fim) => mover(i, d, ini, fim)} />

  const linhaTarefa = (i: Item, extra?: React.ReactNode) => {
    const t = i.tarefa!
    return (
      <div key={i.chave} className={`g-tr${t.concluida_em ? ' feita' : ''}`} draggable={!provisorio(i)}
        onDragStart={e => { e.dataTransfer.setData('text/nucleus', i.chave); e.dataTransfer.effectAllowed = 'move' }}>
        <button type="button" className="g-chk" aria-label={t.concluida_em ? 'Reabrir' : 'Concluir'} onClick={() => !provisorio(i) && concluir(t)}><Check size={12} strokeWidth={3.5} /></button>
        <div role="button" tabIndex={0} onClick={e => abrirItem(i, e.currentTarget)} onKeyDown={e => e.key === 'Enter' && abrirItem(i, e.currentTarget)}>
          {t.titulo}{extra ?? (!listaSel && nomeLista(t.lista_id) && <small>{nomeLista(t.lista_id)}</small>)}</div>
        <button type="button" aria-label={t.importante ? 'Tirar de importante' : 'Marcar como importante'} onClick={() => !provisorio(i) && estrela(t)}>
          <Star size={18} className={`est${t.importante ? ' on' : ''}`} /></button>
      </div>)
  }
  const mostrarTarefas = (v: boolean) => { setTarefasAbertas(v); lembrar('agenda-tarefas', v); if (celular) setPop(null) }

  return (
    <main className={`ag${esq ? '' : ' esq-fechada'}${tarefasAbertas ? '' : ' sem-tarefas'}${busca !== null ? ' buscando' : ''}`}>
      {carregando && <div className="g-carregando" />}
      <header className="g-topo">
        <button className="g-ic" onClick={() => { setEsq(!esq); lembrar('agenda-esq', !esq) }} aria-label="Menu principal" aria-expanded={esq}><Menu size={22} /></button>
        <span className="g-logo"><i>{dn(p.hoje)}</i><span>Agenda</span></span>
        <button className="g-hoje" onClick={() => ir(p.hoje)} title={longo(p.hoje)}>Hoje</button>
        <button className="g-ic g-pc" onClick={() => ir(passo(visao, foco, -1, celular))} aria-label="Anterior" title="Anterior (K)"><ChevronLeft size={22} /></button>
        <button className="g-ic g-pc" onClick={() => ir(passo(visao, foco, 1, celular))} aria-label="Próximo" title="Próximo (J)"><ChevronRight size={22} /></button>
        <h1 className="g-tit">{titulo}</h1>
        <label className="g-busca"><Search size={20} />
          <input ref={campoBusca} value={busca ?? ''} onChange={e => setBusca(e.target.value)} placeholder="Pesquisar na agenda e nas tarefas" />
          <button type="button" className="g-ic" onClick={() => setBusca(null)} aria-label="Fechar pesquisa"><X size={20} /></button></label>
        {busca === null && <button className="g-ic" onClick={() => setBusca('')} aria-label="Pesquisar" title="Pesquisar (/)"><Search size={20} /></button>}
        <button className="g-hojem" onClick={() => ir(p.hoje)} aria-label="Hoje">{dn(p.hoje)}</button>
        <button className="g-ic g-pc" onClick={() => setDlg('atalhos')} aria-label="Atalhos do teclado" title="Atalhos (?)"><Keyboard size={20} /></button>
        <button className="g-ic" onClick={() => setDlg('ajustes')} aria-label="Ajustes da agenda" title="Ajustes"><Settings size={20} /></button>
        <div className="g-vis">
          <button onClick={() => setMenu(menu === 'vis' ? null : 'vis')} aria-expanded={menu === 'vis'}>{nomeVisao(visao)}<ChevronDown size={18} /></button>
          {menu === 'vis' && <div className="g-menu">{VISOES.map(v => <button key={v} onClick={() => ir(foco, v)}><span>{nomeVisao(v)}</span><kbd>{TECLA_VISAO[v]}</kbd></button>)}</div>}
        </div>
        {celular && <button className={`g-ic${tarefasAbertas ? ' on' : ''}`} onClick={() => mostrarTarefas(!tarefasAbertas)} aria-label="Tarefas"><ListTodo size={22} /></button>}
      </header>
      <div className="g-mvis">{VISOES.map(v => <button key={v} aria-pressed={visao === v} onClick={() => ir(foco, v)}>{nomeVisao(v)}</button>)}
        {p.vr && almoco && foco === p.hoje && <VrDia vr={p.vr} curto />}</div>

      <div className="g-corpo">
        <aside className="g-esq" aria-label="Calendário e agendas">
          <div className="g-criar">
            <button onClick={() => setMenu(menu === 'criar' ? null : 'criar')} aria-expanded={menu === 'criar'}><Plus size={24} />Criar<ChevronDown size={16} style={{ color: 'var(--mu)' }} /></button>
            {menu === 'criar' && <div className="g-menu">
              <button onClick={() => criarCompleto('evento')}><Calendar size={20} />Evento</button>
              <button onClick={() => criarCompleto('tarefa')}><CircleCheck size={20} />Tarefa</button></div>}
          </div>

          <div className="g-mini">
            <h4><span>{cap(MES[Number(mini.slice(5, 7)) - 1])} de {mini.slice(0, 4)}</span>
              <button className="g-ic" onClick={() => outroMini(-1)} aria-label="Mês anterior"><ChevronLeft size={16} /></button>
              <button className="g-ic" onClick={() => outroMini(1)} aria-label="Próximo mês"><ChevronRight size={16} /></button></h4>
            <div className="g-mg">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, k) => <span key={k}>{x}</span>)}
              {Array.from({ length: 42 }, (_, k) => somarDias(miniIni, k)).map(d => (
                <button key={d} onClick={() => ir(d)} aria-label={longo(d)}
                  className={[d === p.hoje ? 'hj' : d === foco ? 'sel' : d >= faixaDe && d <= faixaAte ? 'faixa' : '', d.slice(0, 7) !== mini ? 'fora' : ''].join(' ')}>{dn(d)}</button>))}
            </div>
          </div>

          {(p.clima || p.look?.nomes.length || p.vr) && (
            <div className="g-diac">
              <h5>Hoje, {SEML[diaDaSemana(p.hoje)]}</h5>
              {p.clima && <div className="g-clima"><IconeTempo codigo={p.clima.codigo} /><div><b>{p.clima.max}°</b>
                <small>mín. {p.clima.min}° · {p.clima.chuva >= 50 ? `chuva${p.clima.chuvaHora ? ` às ${p.clima.chuvaHora}` : ` ${p.clima.chuva}%`}` : tempoTexto(p.clima.codigo).toLowerCase()}</small></div></div>}
              {p.look && p.look.nomes.length > 0 && <Link className="g-look" href="/guarda-roupa"><Shirt size={18} /><span>{p.look.usado ? 'Look de hoje' : 'Look'}: {p.look.nomes.join(', ').toLowerCase()}.</span></Link>}
              {p.vr && <VrDia vr={p.vr} />}
            </div>)}

          <div className="g-cals">
            <h5>Minhas agendas{!p.google.conectado && <a href="/api/drive/conectar?para=agenda">Conectar Google</a>}</h5>
            {p.agendas.map(a => (
              <label key={a.google_id} style={{ '--c': a.cor } as React.CSSProperties} title={a.nome}>
                <input type="checkbox" checked={ligada(`g:${a.google_id}`)} onChange={e => ligar(`g:${a.google_id}`, e.target.checked)} /><span>{a.nome}</span>
                {!a.pode_editar && <small>só leitura</small>}</label>))}
            <h5>Do Nucleus</h5>
            {CAMADAS.map(k => (
              <label key={k} style={{ '--c': CORES_CAMADA[k] } as React.CSSProperties}>
                <input type="checkbox" checked={ligada(k)} onChange={e => ligar(k, e.target.checked)} /><span>{NOME_CAMADA[k]}</span></label>))}
          </div>
        </aside>
        <div className="g-veu" onClick={() => setEsq(false)} />

        <section className="g-vista" aria-label="Calendário"
          onTouchStart={e => { const t = e.touches[0]; toque.current = { x: t.clientX, y: t.clientY } }}
          onTouchEnd={e => {
            // No iPhone, deslizar para os lados troca de período (as setas ficam só no PC).
            const t = e.changedTouches[0], o = toque.current
            toque.current = null
            if (!o || busca !== null || pop) return
            const dx = t.clientX - o.x, dy = t.clientY - o.y
            if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) ir(passo(visao, foco, dx < 0 ? 1 : -1, celular))
          }}>
          {!p.google.conectado && <div className="g-faixa"><span>Conecte o Google Agenda para ver e criar eventos. As tarefas já funcionam.</span><a href="/api/drive/conectar?para=agenda">Conectar</a></div>}
          {p.google.conectado && p.google.erro && <div className="g-faixa"><span>O Google respondeu com erro: {p.google.erro}</span>
            <button onClick={() => iniciar(async () => { const r = await sincronizar(true); aviso(r.erro ?? 'Sincronizado') })}>Tentar de novo</button><a href="/api/drive/conectar?para=agenda">Reconectar</a></div>}
          {busca === null && visao !== 'prog' && avisoCorreio && <FaixaAvisoCorreio aviso={avisoCorreio} />}
          {visao === 'dia' && busca === null && correio && <FaixaCorreio key={foco} cartas={correio.porDia[foco] ?? []} correio={correio} />}
          {vista}
        </section>

        <aside className="g-dir" aria-label="Tarefas">
          <header><h2>Tarefas</h2>
            {listaSel && <button className="g-ic" aria-label="Apagar esta lista" title="Apagar esta lista (as tarefas ficam, sem lista)" onClick={() => {
              const l = listas.find(x => x.id === listaSel)
              if (!l || !confirm(`Apagar a lista ${l.nome}? As tarefas ficam, sem lista.`)) return
              setListaSel(''); iniciar(async () => { const r = await apagarLista(l.id); aviso(r.erro ?? 'Lista apagada') })
            }}><Trash2 size={18} /></button>}
            <button className="g-ic" onClick={() => mostrarTarefas(false)} aria-label="Fechar tarefas"><X size={20} /></button></header>
          <div className="g-listas">
            <button aria-pressed={!listaSel} onClick={() => setListaSel('')}>Todas</button>
            {listas.map(l => <button key={l.id} aria-pressed={listaSel === l.id} style={{ '--c': l.cor } as React.CSSProperties} onClick={() => setListaSel(l.id)}><i />{l.nome}</button>)}
            {novaLista === null
              ? <button onClick={() => setNovaLista('')}>+ Lista</button>
              : <form onSubmit={e => {
                  e.preventDefault(); const nome = novaLista.trim(); setNovaLista(null)
                  if (nome) iniciar(async () => { const r = await salvarLista(nome, CORES_LISTA[listas.length % CORES_LISTA.length]); aviso(r.erro ?? `Lista criada: ${nome}`) })
                }}><input autoFocus value={novaLista} onChange={e => setNovaLista(e.target.value)} onBlur={() => !novaLista.trim() && setNovaLista(null)} placeholder="Nome da lista" aria-label="Nome da nova lista" /></form>}
          </div>
          <label className="g-add"><CirclePlus size={22} />
            <input placeholder="Adicionar uma tarefa" onKeyDown={e => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { novaTarefa(v); e.currentTarget.value = '' } }} /></label>
          <div className="g-tl"
            onDragOver={e => { if (e.dataTransfer.types.includes('text/nucleus')) { e.preventDefault(); e.currentTarget.classList.add('sobre') } }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) e.currentTarget.classList.remove('sobre') }}
            onDrop={e => {
              e.preventDefault(); e.currentTarget.classList.remove('sobre')
              const i = todos.find(x => x.chave === e.dataTransfer.getData('text/nucleus'))
              if (i?.tarefa && i.data && !provisorio(i)) moverT(i.tarefa, null, null)
            }}>
            {atrasadas.length > 0 && <><h3 className="atr"><span>Atrasadas</span><span>{atrasadas.length}</span></h3>
              {atrasadas.map(i => { const d = i.tarefa!.data!; return linhaTarefa(i, <small className="atr">{SEML[diaDaSemana(d)]}, {dn(d)}/{d.slice(5, 7)}{!listaSel && nomeLista(i.tarefa!.lista_id) ? ` · ${nomeLista(i.tarefa!.lista_id)}` : ''}</small>) })}</>}
            <h3><span>Sem data</span><span>{semData.length}</span></h3>
            {semData.map(i => linhaTarefa(i))}
            <p className="g-dica">{semData.length ? 'Arraste uma tarefa para um dia ou horário da agenda.' : 'Nada sem data. Tarefas com dia ficam na agenda.'}</p>
            {feitas.length > 0 && <><h3><span>Concluídas</span><span>{feitas.length}</span></h3>
              {feitas.map(i => linhaTarefa(i, <small>{i.tarefa!.data ? `${dn(i.tarefa!.data)}/${i.tarefa!.data.slice(5, 7)}` : 'sem data'}</small>))}</>}
          </div>
        </aside>
        <div className="g-trilho"><button className={`g-ic${tarefasAbertas ? ' on' : ''}`} onClick={() => mostrarTarefas(!tarefasAbertas)} aria-label={tarefasAbertas ? 'Esconder tarefas' : 'Mostrar tarefas'} title="Tarefas"><ListTodo size={20} /></button></div>
      </div>

      {pop && (
        <Pop ancora={pop.ancora} fechar={fecharPop}>
          {pop.tipo === 'det'
            ? <Detalhe i={pop.i} agenda={agendaDe(pop.i)} lista={listas.find(l => l.id === pop.i.tarefa?.lista_id)} editavel={editavel(pop.i)}
                fechar={fecharPop} editar={() => { setPop(null); abrir({ item: pop.i }) }} apagar={() => apagar(pop.i)} duplicar={() => duplicar(pop.i)}
                concluir={() => concluir(pop.i.tarefa!)} responder={r => responder(pop.i, r)} />
            : <Rapido key={`${pop.data}${pop.ini}`} novo={pop} listas={listas} listaPadrao={listaSel} podeEvento={Boolean(principal)}
                mudarTipo={t => setPop({ ...pop, quer: t })} fechar={fecharPop} salvar={d => criar(pop, d)}
                mais={d => { setPop(null); abrir({ tipo: pop.quer, data: pop.data, hora: pop.ini, horaFim: pop.fim, titulo: d.titulo || undefined, lista: d.lista || undefined }) }} />}
        </Pop>)}

      {dlg === 'atalhos' && (
        <div className="g-dlg" onClick={e => e.target === e.currentTarget && setDlg(null)}><div role="dialog" aria-label="Atalhos do teclado">
          <h2>Atalhos do teclado</h2>
          <div className="g-atalhos">{ATALHOS.map(([k, d]) => <Fragment key={k}><kbd>{k}</kbd><span>{d}</span></Fragment>)}</div>
          <div className="g-rod"><button className="g-bt p" onClick={() => setDlg(null)}>Fechar</button></div></div></div>)}
      {dlg === 'ajustes' && (
        <div className="g-dlg" onClick={e => e.target === e.currentTarget && setDlg(null)}><div role="dialog" aria-label="Ajustes da agenda">
          <Ajustes avisos={p.avisos} pessoas={p.pessoas} google={p.google} fechar={() => setDlg(null)} /></div></div>)}

      {toast && <div className="g-toast" role="status" key={toast.n}><span>{toast.texto}</span>
        {toast.desfazer && <button onClick={() => { const f = toast.desfazer!; setToast(null); f() }}>Desfazer</button>}</div>}
    </main>
  )
}
