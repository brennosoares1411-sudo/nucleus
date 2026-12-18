// Formato único que as telas usam: evento do Google, tarefa e aniversário viram "Item" de um dia.
// Brasil sem horário de verão desde 2019: o fuso de São Paulo é fixo em -03:00.
import type { SupabaseClient } from '@supabase/supabase-js'
import { hojeSP, somarDias } from '@/lib/linguagem'
import { vencimentos } from '@/lib/financas-dados'
import { frescor, HORARIOS, REFEICOES, type PrefCasa } from '@/lib/casa'
import { planoEfetivo, proximosTreinos, tituloPlanejado, type PrefTreinoPlano } from '@/lib/treino-plano'
import { minutosDe, tituloBloco, tituloDoDia } from '@/lib/estudos-hoje'

export const OFFSET = '-03:00'

export type Lista = { id: string; nome: string; cor: string }
export type Agenda = { google_id: string; nome: string; cor: string; ligada: boolean; principal: boolean; pode_editar: boolean }
export type Tarefa = {
  id: string; titulo: string; data: string | null; hora: string | null; prazo: string | null; importante: boolean
  repeticao: string | null; lembrete_min: number | null; notas: string | null; anexo_url: string | null; vinculo: string | null
  lista_id: string | null; concluida_em: string | null; no_google: boolean
}
export type Evento = {
  agenda_id: string; google_id: string; serie_id: string | null; titulo: string; inicio: string | null; fim: string | null
  dia_inicio: string | null; dia_fim: string | null; local: string | null; descricao: string | null; meet_url: string | null
  cor: string | null; organizador: string | null; minha_resposta: string | null; lembrete_min: number | null; link: string | null
  convidados: { email?: string; nome?: string | null; resposta?: string; eu?: boolean }[] | null
}
export type Item = {
  chave: string
  tipo: 'evento' | 'tarefa' | 'aniversario' | 'conta' | 'casa' | 'refeicao' | 'treino' | 'bilheteria' | 'estudo' | 'estudio'
  titulo: string
  data: string // dia em que aparece
  ini: number | null // minutos desde 00:00; null = dia todo / sem hora
  fim: number | null
  cor: string
  tarefa?: Tarefa
  evento?: Evento
  href?: string // itens de outros módulos abrem a página deles
}

// Cores de camada na paleta de eventos do Google (revisão de 14/12).
export const CORES_CAMADA = { tarefas: '#3f51b5', aniversarios: '#8e24aa', treino: '#f4511e', contas: '#33b679', casa: '#f6bf26', refeicoes: '#e67c73', bilheteria: '#d81b60', estudos: '#0b8043', estudio: '#ad1457' }
const COR_TAREFA = CORES_CAMADA.tarefas
const COR_ANIVERSARIO = CORES_CAMADA.aniversarios

export const minutos = (hora: string | null) => hora ? Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5)) : null

export function itemDeTarefa(t: Tarefa, listas: Lista[]): Item {
  const ini = minutos(t.hora)
  return { chave: `t:${t.id}`, tipo: 'tarefa', titulo: t.titulo, data: t.data ?? '', ini, fim: ini == null ? null : ini + 30, cor: listas.find(l => l.id === t.lista_id)?.cor ?? COR_TAREFA, tarefa: t }
}

export function itensDeEvento(e: Evento, agendas: Agenda[], de: string, ate: string): Item[] {
  const cor = e.cor ?? agendas.find(a => a.google_id === e.agenda_id)?.cor ?? '#039be5'
  const base = { tipo: 'evento' as const, titulo: e.titulo, cor, evento: e }
  if (e.inicio) {
    const i = hojeSP(new Date(e.inicio)), f = hojeSP(new Date(e.fim ?? e.inicio))
    // ponytail: evento com hora que atravessa a meia-noite aparece só no dia em que começa, cortado às 24h.
    return [{ ...base, chave: `e:${e.agenda_id}:${e.google_id}`, data: i.data, ini: i.minuto, fim: f.data > i.data ? 1440 : Math.max(f.minuto, i.minuto + 15) }]
  }
  const itens: Item[] = []
  for (let d = e.dia_inicio! < de ? de : e.dia_inicio!; d < e.dia_fim! && d <= ate; d = somarDias(d, 1))
    itens.push({ ...base, chave: `e:${e.agenda_id}:${e.google_id}:${d}`, data: d, ini: null, fim: null })
  return itens
}

export function aniversarios(pessoas: { id: string; nome: string; aniversario: string }[], de: string, ate: string): Item[] {
  const itens: Item[] = []
  for (const p of pessoas) {
    const [ano, mes, dia] = p.aniversario.split('-')
    for (const a of new Set([de.slice(0, 4), ate.slice(0, 4)])) {
      const data = `${a}-${mes}-${dia}`
      if (data < de || data > ate) continue
      const idade = ano !== '1900' ? `, ${Number(a) - Number(ano)} anos` : ''
      itens.push({ chave: `a:${p.id}:${a}`, tipo: 'aniversario', titulo: `${p.nome}${idade}`, data, ini: null, fim: null, cor: COR_ANIVERSARIO, href: `/pessoas?p=${p.id}` })
    }
  }
  return itens
}

export async function carregarBase(supabase: SupabaseClient) {
  const [{ data: agendas }, { data: listas }, { data: pref }] = await Promise.all([
    supabase.from('agendas').select('google_id, nome, cor, ligada, principal, pode_editar').order('principal', { ascending: false }).order('nome'),
    supabase.from('listas').select('id, nome, cor').order('criado_em'),
    supabase.from('preferencias').select('camadas, avisos').maybeSingle(),
  ])
  return {
    agendas: (agendas ?? []) as Agenda[], listas: (listas ?? []) as Lista[],
    camadas: (pref?.camadas ?? { aniversarios: true }) as Record<string, boolean>,
    avisos: (pref?.avisos ?? { compromissos: true, tarefas: true }) as Record<string, boolean>,
  }
}

/** Tudo que aparece entre `de` e `ate` (inclusive), já como Item. */
export async function carregarPeriodo(supabase: SupabaseClient, de: string, ate: string) {
  const base = await carregarBase(supabase)
  const fimISO = `${somarDias(ate, 1)}T00:00:00${OFFSET}`, iniISO = `${de}T00:00:00${OFFSET}`
  const [{ data: tarefas }, { data: eventos }, { data: pessoas }] = await Promise.all([
    supabase.from('tarefas').select('*').gte('data', de).lte('data', ate),
    supabase.from('eventos').select('*').or(`and(inicio.lt.${fimISO},fim.gt.${iniISO}),and(dia_inicio.lte.${ate},dia_fim.gt.${de})`),
    base.camadas.aniversarios ? supabase.from('pessoas').select('id, nome, aniversario').not('aniversario', 'is', null) : Promise.resolve({ data: [] }),
  ])
  const ligadas = new Set(base.agendas.filter(a => a.ligada).map(a => a.google_id))
  const itens = [
    ...((tarefas ?? []) as Tarefa[]).map(t => itemDeTarefa(t, base.listas)),
    ...((eventos ?? []) as Evento[]).filter(e => ligadas.has(e.agenda_id)).flatMap(e => itensDeEvento(e, base.agendas, de, ate)),
    ...aniversarios((pessoas ?? []) as { id: string; nome: string; aniversario: string }[], de, ate),
    ...(base.camadas.contas !== false ? await contasDoPeriodo(supabase, de, ate) : []),
    ...(base.camadas.casa !== false ? await casaDoPeriodo(supabase, de, ate) : []),
    ...(base.camadas.refeicoes !== false ? await refeicoesDoPeriodo(supabase, de, ate) : []),
    ...(base.camadas.treino !== false ? await treinosDoPeriodo(supabase, de, ate) : []),
    ...(base.camadas.bilheteria !== false ? await bilheteriaDoPeriodo(supabase, de, ate) : []),
    ...(base.camadas.estudos !== false ? await estudosDoPeriodo(supabase, de, ate) : []),
    ...(base.camadas.estudio !== false ? await estudioDoPeriodo(supabase, de, ate) : []),
  ].filter(i => i.data >= de && i.data <= ate)
  return { ...base, itens }
}

/** Tarefas abertas com data antes de hoje (nunca mudam de data sozinhas) e as sem data. */
export async function carregarPendentes(supabase: SupabaseClient, hoje: string) {
  const [{ data: atrasadas }, { data: semData }] = await Promise.all([
    supabase.from('tarefas').select('*').lt('data', hoje).is('concluida_em', null).order('data'),
    supabase.from('tarefas').select('*').is('data', null).is('concluida_em', null).order('criado_em'),
  ])
  return { atrasadas: (atrasadas ?? []) as Tarefa[], semData: (semData ?? []) as Tarefa[] }
}

/** Camada "Contas": faturas, fixas ainda não pagas e o salário previsto (de Finanças). Falha aqui não derruba a Agenda. */
async function contasDoPeriodo(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  try {
    const { data } = await supabase.auth.getClaims()
    if (!data?.claims) return []
    const hoje = hojeSP().data
    const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
    return (await vencimentos(supabase, data.claims.sub, de < hoje ? hoje : de, ate)).map((v, i) => ({
      chave: `c:${v.data}:${i}`, tipo: 'conta' as const, titulo: `${v.tipo === 'renda' ? '+' : ''}${v.nome} ${fmt.format(v.valor)}`, data: v.data, ini: null, fim: null,
      cor: CORES_CAMADA.contas,
    }))
  } catch { return [] }
}

const COR_CASA = CORES_CAMADA.casa
/** Camada "Casa": pendências com prazo e o próximo vencimento de cada rotina. O que já passou aparece hoje. Sem cadastro duplo. */
async function casaDoPeriodo(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  try {
    const hoje = hojeSP().data
    const [{ data: pend }, { data: rot }] = await Promise.all([
      supabase.from('pendencias').select('id, nome, prazo, status').neq('status', 'feito').not('prazo', 'is', null).lte('prazo', ate),
      supabase.from('rotinas').select('id, nome, cada, ultima'),
    ])
    const todos = [
      ...(pend ?? []).map(p => ({ chave: `p:${p.id}`, tipo: 'casa' as const, titulo: `${p.nome}${p.status === 'aguardando' ? ' (aguardando)' : ''}`, data: p.prazo as string, href: `/casa?p=${p.id}` })),
      ...(rot ?? []).map(r => ({ chave: `r:${r.id}`, tipo: 'casa' as const, titulo: r.nome as string, data: frescor(r.cada, r.ultima, hoje).vence, href: '/casa' })),
    ]
    // No máximo UM item da Casa por dia: o que já passou conta como hoje. O detalhe fica na Casa.
    const porDia = new Map<string, { n: number; atrasadas: number; um: typeof todos[number] }>()
    for (const i of todos) {
      const d = i.data < hoje ? hoje : i.data
      const g = porDia.get(d) ?? { n: 0, atrasadas: 0, um: i }
      g.n++; if (i.data < hoje) g.atrasadas++
      porDia.set(d, g)
    }
    return [...porDia].filter(([d]) => d >= de && d <= ate).map(([d, g]): Item => ({
      chave: `casa:${d}`, tipo: 'casa', data: d, ini: null, fim: null, cor: COR_CASA,
      href: g.n === 1 ? g.um.href : '/casa',
      titulo: g.n === 1 ? `${g.atrasadas ? 'Atrasada: ' : ''}${g.um.titulo}` : `Casa: ${g.n} coisas${g.atrasadas ? ` (${g.atrasadas} atrasada${g.atrasadas > 1 ? 's' : ''})` : ''}`,
    }))
  } catch { return [] }
}

/** Camada "Refeições": o cardápio planejado, no horário de cada refeição (Ajustes da Casa). */
async function refeicoesDoPeriodo(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  try {
    const [{ data: refs }, { data: pref }] = await Promise.all([
      supabase.from('refeicoes').select('id, data, tipo, nome_extra, hora_extra, espaco, texto, receitas(nome)').gte('data', de).lte('data', ate),
      supabase.from('preferencias').select('casa').maybeSingle(),
    ])
    const horarios = { ...HORARIOS, ...((pref?.casa ?? {}) as PrefCasa).horarios }
    const nomes = Object.fromEntries(REFEICOES)
    return (refs ?? []).map(r => {
      const receita = (r.receitas as unknown as { nome: string } | null)?.nome
      const o_que = receita ?? r.texto ?? { delivery: 'Delivery', fora: 'Comer fora', sobra: 'Sobra', receita: '' }[r.espaco as string] ?? ''
      const ini = minutos(r.tipo === 'extra' ? r.hora_extra : horarios[r.tipo as keyof typeof HORARIOS])
      return { chave: `m:${r.id}`, tipo: 'refeicao' as const, titulo: `${r.tipo === 'extra' ? r.nome_extra ?? 'Refeição' : nomes[r.tipo]}: ${o_que}`, data: r.data,
        ini, fim: ini == null ? null : ini + 30, cor: CORES_CAMADA.refeicoes, href: '/receitas?aba=semana' }
    })
  } catch { return [] }
}

/** Camada "Bilheteria": shows e peças com ingresso (e os "quero ir" com data). Tocar abre o ingresso. */
async function bilheteriaDoPeriodo(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  try {
    const { data } = await supabase.from('bilheteria').select('id, titulo, status, data, hora').in('status', ['comprado', 'quero']).gte('data', de).lte('data', ate)
    return (data ?? []).map(e => {
      const ini = minutos(e.hora)
      return { chave: `b:${e.id}`, tipo: 'bilheteria' as const, titulo: `${e.status === 'quero' ? 'Quero ir: ' : '🎟 '}${e.titulo}`, data: e.data as string, ini, fim: ini == null ? null : Math.min(1440, ini + 150),
        cor: CORES_CAMADA.bilheteria, href: `/bilheteria?e=${e.id}${e.status === 'comprado' ? '&ingresso=1' : ''}` }
    })
  } catch { return [] }
}

/** Camada "Treino": os treinos espelhados do Hevy, na hora em que começaram, e os planejados (A, B, C) nos próximos dias. */
async function treinosDoPeriodo(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  try {
    const { data } = await supabase.from('treinos').select('id, titulo, inicio, fim').gte('inicio', `${de}T00:00:00${OFFSET}`).lt('inicio', `${somarDias(ate, 1)}T00:00:00${OFFSET}`)
    return [...await treinosPlanejados(supabase, de, ate), ...(data ?? []).map(t => {
      const i = hojeSP(new Date(t.inicio)), f = t.fim ? hojeSP(new Date(t.fim)) : null
      return { chave: `w:${t.id}`, tipo: 'treino' as const, titulo: t.titulo, data: i.data, ini: i.minuto, fim: f && f.data === i.data ? Math.max(f.minuto, i.minuto + 15) : i.minuto + 60, cor: CORES_CAMADA.treino, href: `/treino?t=${t.id}` }
    })]
  } catch { return [] }
}
async function treinosPlanejados(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  const hoje = hojeSP().data
  if (ate < hoje) return []
  const [{ data: pref }, { data: rot }, { data: feitos }] = await Promise.all([
    supabase.from('preferencias').select('treino').maybeSingle(),
    supabase.from('hevy_rotinas').select('hevy_id, titulo'),
    supabase.from('treinos').select('titulo, inicio').gte('inicio', `${somarDias(hoje, -45)}T00:00:00${OFFSET}`),
  ])
  const rotinas = (rot ?? []).map(r => ({ id: r.hevy_id as string, titulo: r.titulo as string }))
  if (!rotinas.length) return []
  const plano = planoEfetivo((pref?.treino ?? {}) as PrefTreinoPlano, rotinas)
  const dias = Math.min(70, Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86400000) + 1)
  return proximosTreinos(hoje, plano, rotinas, (feitos ?? []).map(t => ({ dia: hojeSP(new Date(t.inicio as string)).data, titulo: t.titulo as string })), dias)
    .filter(p => !p.feito && p.data >= de && p.data <= ate)
    .map(p => ({ chave: `wp:${p.data}`, tipo: 'treino' as const, titulo: tituloPlanejado(p.letra, rotinas.find(r => r.id === p.rotina)?.titulo), data: p.data, ini: plano.hora, fim: plano.hora == null ? null : plano.hora + 75, cor: CORES_CAMADA.treino, href: '/treino' }))
}


/** Camada "Estúdio" (só leitura): o que você fez no dia. "Estúdio: 2 fitas, 1 versão da letra". */
async function estudioDoPeriodo(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  try {
    const ini = `${de}T00:00:00${OFFSET}`, fim = `${somarDias(ate, 1)}T00:00:00${OFFSET}`
    const [{ data: fitas }, { data: versoes }, { data: mural }] = await Promise.all([
      supabase.from('estudio_fitas').select('criada_em').gte('criada_em', ini).lt('criada_em', fim).limit(2000),
      supabase.from('estudio_versoes').select('criada_em').gte('criada_em', ini).lt('criada_em', fim).limit(2000),
      supabase.from('mural_itens').select('criado_em').gte('criado_em', ini).lt('criado_em', fim).limit(2000),
    ])
    const dias = new Map<string, number[]>()
    const somar = (l: { criada_em?: unknown; criado_em?: unknown }[] | null, k: number) => { for (const x of l ?? []) { const d = hojeSP(new Date((x.criada_em ?? x.criado_em) as string)).data; const v = dias.get(d) ?? [0, 0, 0]; v[k]++; dias.set(d, v) } }
    somar(fitas, 0); somar(versoes, 1); somar(mural, 2)
    const plural = (n: number, um: string, varios: string) => n ? `${n} ${n === 1 ? um : varios}` : null
    return [...dias].map(([d, [f, v, m]]): Item => ({ chave: `st:${d}`, tipo: 'estudio', data: d, ini: null, fim: null, cor: CORES_CAMADA.estudio, href: f ? '/estudio/fitas' : m && !v ? '/mural' : '/estudio',
      titulo: `Estúdio: ${[plural(f, 'fita', 'fitas'), plural(v, 'versão da letra', 'versões da letra'), plural(m, 'item no mural', 'itens no mural')].filter(Boolean).join(', ')}` }))
  } catch { return [] }
}

/** Camada "Estudos": blocos planejados (na hora marcada) e, nos dias passados, o que foi concluído ("Estudos: 3 aulas de Python"). */
async function estudosDoPeriodo(supabase: SupabaseClient, de: string, ate: string): Promise<Item[]> {
  try {
    const [{ data: blocos }, { data: feitas }] = await Promise.all([
      supabase.from('estudos_blocos').select('id, data, hora, minutos, curso_id, estudos_cursos(titulo)').gte('data', de).lte('data', ate),
      supabase.from('estudos_aulas').select('concluida_em, curso_id, estudos_cursos(titulo)').gte('concluida_em', `${de}T00:00:00${OFFSET}`).lt('concluida_em', `${somarDias(ate, 1)}T00:00:00${OFFSET}`).limit(2000),
    ])
    const nome = (x: { estudos_cursos: unknown }) => (x.estudos_cursos as { titulo: string } | null)?.titulo ?? 'Curso'
    const porDia = new Map<string, { curso: string; concluida_em: string }[]>()
    for (const a of feitas ?? []) {
      const d = hojeSP(new Date(a.concluida_em as string)).data
      porDia.set(d, [...(porDia.get(d) ?? []), { curso: nome(a), concluida_em: a.concluida_em as string }])
    }
    return [
      ...(blocos ?? []).map(b => {
        const ini = minutosDe(b.hora as string | null)
        return { chave: `eb:${b.id}`, tipo: 'estudo' as const, titulo: tituloBloco(nome(b), b.minutos as number), data: b.data as string, ini, fim: ini == null ? null : Math.min(1440, ini + (b.minutos as number)),
          cor: CORES_CAMADA.estudos, href: `/estudos/curso/${b.curso_id}` }
      }),
      ...[...porDia].map(([d, f]): Item => ({ chave: `ef:${d}`, tipo: 'estudo', titulo: tituloDoDia(f)!, data: d, ini: null, fim: null, cor: CORES_CAMADA.estudos, href: '/estudos' })),
    ]
  } catch { return [] }
}
