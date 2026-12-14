// Google Agenda por fetch puro: sincroniza o espelho (agendas e eventos) e grava o que muda no Nucleus.
// Sincronização: janela fixa de 1 ano para trás e 1 para a frente, relida inteira a cada vez, com recorrências
// expandidas pelo Google (singleEvents). Correta para qualquer recorrência e custa 1 chamada por agenda.
// ponytail: janela relida inteira; trocar por syncToken se o número de eventos crescer muito.
import { supabaseAdmin } from '@/lib/supabase/server'
import { tokenDeAcesso } from '@/lib/google'
import { somarDias } from '@/lib/linguagem'

const API = 'https://www.googleapis.com/calendar/v3'
const FUSO = 'America/Sao_Paulo'
const JANELA_DIAS = 365
const AGENDA_ANIVERSARIOS = 'addressbook#contacts@group.v.calendar.google.com'

// Cores de evento do Google (colorId 1–11).
const CORES_EVENTO: Record<string, string> = {
  1: '#7986cb', 2: '#33b679', 3: '#8e24aa', 4: '#e67c73', 5: '#f6bf26', 6: '#f4511e',
  7: '#039be5', 8: '#616161', 9: '#3f51b5', 10: '#0b8043', 11: '#d50000',
}

/** Cores escuras demais para texto preto são clareadas, mantendo o tom (regra do Nucleus). */
export function clarear(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  const rgb = [n >> 16 & 255, n >> 8 & 255, n & 255]
  const lum = (c: number) => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 }
  const L = .2126 * lum(rgb[0]) + .7152 * lum(rgb[1]) + .0722 * lum(rgb[2])
  if (L >= .25) return hex
  const t = Math.min(.7, (.25 - L) * 2.6 + .2) // quanto mais escura, mais branco
  return '#' + rgb.map(c => Math.round(c + (255 - c) * t).toString(16).padStart(2, '0')).join('')
}

type Gevento = {
  id: string; status?: string; summary?: string; location?: string; description?: string; htmlLink?: string
  colorId?: string; recurringEventId?: string; hangoutLink?: string
  start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string }
  organizer?: { email?: string; displayName?: string; self?: boolean }
  attendees?: { email?: string; displayName?: string; self?: boolean; responseStatus?: string; organizer?: boolean }[]
  reminders?: { useDefault?: boolean; overrides?: { method: string; minutes: number }[] }
  conferenceData?: { entryPoints?: { entryPointType: string; uri: string }[] }
  extendedProperties?: { private?: Record<string, string> }
}

async function contexto(userId: string) {
  const admin = supabaseAdmin()
  const { data } = await admin.from('integracoes').select('google_refresh_token, google_escopos').eq('user_id', userId).single()
  if (!data?.google_refresh_token || !data.google_escopos?.includes('calendar.events')) throw new Error('Google Agenda não autorizado.')
  const token = await tokenDeAcesso(data.google_refresh_token)
  const g = async (caminho: string, init: RequestInit = {}) => {
    const r = await fetch(`${API}${caminho}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers } })
    if (r.status === 204 || r.status === 410) return null // apagado (410 = já não existia)
    const j = await r.json()
    if (!r.ok) throw new Error(`Google Agenda: ${j.error?.message ?? r.status}`)
    return j
  }
  return { admin, g }
}

const enc = encodeURIComponent

function paraLinha(userId: string, agendaId: string, e: Gevento, lembretePadrao: number | null, agora: string) {
  const eu = e.attendees?.find(a => a.self)
  const popup = e.reminders?.useDefault ? lembretePadrao : e.reminders?.overrides?.find(o => o.method === 'popup')?.minutes ?? null
  return {
    user_id: userId, agenda_id: agendaId, google_id: e.id, serie_id: e.recurringEventId ?? null,
    titulo: e.summary || '(sem título)',
    inicio: e.start?.dateTime ?? null, fim: e.end?.dateTime ?? null,
    dia_inicio: e.start?.date ?? null, dia_fim: e.end?.date ?? null,
    local: e.location ?? null, descricao: e.description ?? null,
    meet_url: e.hangoutLink ?? e.conferenceData?.entryPoints?.find(p => p.entryPointType === 'video')?.uri ?? null,
    cor: e.colorId ? CORES_EVENTO[e.colorId] ?? '#039be5' : null, // cor de verdade: a Agenda usa o visual do Google (texto branco)
    organizador: e.organizer?.self ? null : (e.organizer?.displayName ?? e.organizer?.email ?? null),
    minha_resposta: eu && !e.organizer?.self ? eu.responseStatus ?? null : null,
    convidados: e.attendees?.map(a => ({ email: a.email, nome: a.displayName ?? null, resposta: a.responseStatus, eu: Boolean(a.self) })) ?? null,
    lembrete_min: popup, link: e.htmlLink ?? null, sincronizado_em: agora,
  }
}

/** Relê uma agenda inteira na janela e troca o espelho. */
async function sincronizarUma(ctx: Awaited<ReturnType<typeof contexto>>, userId: string, agendaId: string, lembretePadrao: number | null) {
  const agora = new Date().toISOString()
  const hoje = agora.slice(0, 10)
  const linhas: ReturnType<typeof paraLinha>[] = []
  let pagina: string | undefined
  do {
    const q = new URLSearchParams({ singleEvents: 'true', maxResults: '2500', timeMin: `${somarDias(hoje, -JANELA_DIAS)}T00:00:00Z`, timeMax: `${somarDias(hoje, JANELA_DIAS)}T00:00:00Z` })
    if (pagina) q.set('pageToken', pagina)
    const j = await ctx.g(`/calendars/${enc(agendaId)}/events?${q}`)
    for (const e of (j?.items ?? []) as Gevento[]) {
      if (e.status === 'cancelled' || e.extendedProperties?.private?.nucleus_tarefa) continue // tarefas já vivem no Nucleus
      linhas.push(paraLinha(userId, agendaId, e, lembretePadrao, agora))
    }
    pagina = j?.nextPageToken
  } while (pagina)
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await ctx.admin.from('eventos').upsert(linhas.slice(i, i + 500))
    if (error) throw new Error(error.message)
  }
  await ctx.admin.from('eventos').delete().eq('user_id', userId).eq('agenda_id', agendaId).lt('sincronizado_em', agora)
}

/** Lista as agendas da conta e sincroniza as ligadas. Registra erro em integracoes. */
export async function sincronizarAgenda(userId: string) {
  const admin = supabaseAdmin()
  try {
    const ctx = await contexto(userId)
    const lista = await ctx.g('/users/me/calendarList?maxResults=250')
    const { data: atuais } = await admin.from('agendas').select('google_id, ligada').eq('user_id', userId)
    const ligadaAntes = new Map((atuais ?? []).map(a => [a.google_id, a.ligada]))
    const itens = (lista?.items ?? []) as { id: string; summary: string; summaryOverride?: string; backgroundColor?: string; primary?: boolean; accessRole: string; defaultReminders?: { method: string; minutes: number }[] }[]
    const agendas = itens.map(a => ({
      user_id: userId, google_id: a.id, nome: a.summaryOverride ?? a.summary, cor: a.backgroundColor ?? '#039be5',
      principal: Boolean(a.primary), pode_editar: a.accessRole === 'owner' || a.accessRole === 'writer',
      ligada: ligadaAntes.get(a.id) ?? a.id !== AGENDA_ANIVERSARIOS, // aniversários do Google ficam desligados: o Nucleus tem os seus
    }))
    if (agendas.length) await admin.from('agendas').upsert(agendas)
    const sumiram = [...ligadaAntes.keys()].filter(id => !itens.some(a => a.id === id))
    if (sumiram.length) await admin.from('agendas').delete().eq('user_id', userId).in('google_id', sumiram)

    for (const a of agendas) {
      if (!a.ligada) { await admin.from('eventos').delete().eq('user_id', userId).eq('agenda_id', a.google_id); continue }
      const padrao = itens.find(i => i.id === a.google_id)?.defaultReminders?.find(r => r.method === 'popup')?.minutes ?? null
      await sincronizarUma(ctx, userId, a.google_id, padrao)
    }
    await admin.from('integracoes').update({ agenda_sincronizada_em: new Date().toISOString(), agenda_erro: null }).eq('user_id', userId)
  } catch (e) {
    await admin.from('integracoes').update({ agenda_erro: (e as Error).message }).eq('user_id', userId)
    throw e
  }
}

async function ressincronizar(userId: string, agendaId: string) {
  const ctx = await contexto(userId)
  const cal = await ctx.g(`/users/me/calendarList/${enc(agendaId)}`)
  await sincronizarUma(ctx, userId, agendaId, cal?.defaultReminders?.find((r: { method: string }) => r.method === 'popup')?.minutes ?? null)
}

// ---------- Escrita ----------

export type DadosEvento = {
  titulo: string
  data: string // AAAA-MM-DD
  hora: number | null // minutos; null = dia inteiro
  duracaoMin: number
  diaFim?: string // dia inteiro de vários dias (inclusivo)
  local?: string | null
  descricao?: string | null
  repeticao?: string | null
  meet?: boolean
  lembreteMin?: number | null // null = padrão da agenda
  convidados?: string[]
}

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00`
function quando(d: DadosEvento) {
  if (d.hora == null) return { start: { date: d.data }, end: { date: somarDias(d.diaFim ?? d.data, 1) } }
  const fimMin = d.hora + d.duracaoMin
  return {
    start: { dateTime: `${d.data}T${hhmm(d.hora)}`, timeZone: FUSO },
    end: { dateTime: `${somarDias(d.data, Math.floor(fimMin / 1440))}T${hhmm(fimMin % 1440)}`, timeZone: FUSO },
  }
}
function corpo(d: DadosEvento, novo: boolean) {
  return {
    summary: d.titulo, ...quando(d),
    location: d.local ?? '', description: d.descricao ?? '',
    ...(novo || d.repeticao !== undefined ? { recurrence: d.repeticao ? [`RRULE:${d.repeticao}`] : [] } : {}),
    reminders: d.lembreteMin == null ? { useDefault: true } : { useDefault: false, overrides: [{ method: 'popup', minutes: d.lembreteMin }] },
    ...(d.convidados ? { attendees: d.convidados.map(email => ({ email })) } : {}),
    ...(d.meet ? { conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } } } : {}),
  }
}

export async function criarEvento(userId: string, agendaId: string, d: DadosEvento) {
  const ctx = await contexto(userId)
  await ctx.g(`/calendars/${enc(agendaId)}/events?conferenceDataVersion=1&sendUpdates=all`, { method: 'POST', body: JSON.stringify(corpo(d, true)) })
  await ressincronizar(userId, agendaId)
}

/** serie = true altera todas as ocorrências (o evento-mãe). */
export async function alterarEvento(userId: string, agendaId: string, googleId: string, d: DadosEvento, serie: boolean) {
  const ctx = await contexto(userId)
  const { data } = await ctx.admin.from('eventos').select('serie_id').eq('user_id', userId).eq('agenda_id', agendaId).eq('google_id', googleId).single()
  const c: Record<string, unknown> = corpo(d, false)
  let alvo = googleId
  if (data?.serie_id && serie) {
    alvo = data.serie_id
    // A hora muda na série inteira; a data continua a do início da série.
    const mae = await ctx.g(`/calendars/${enc(agendaId)}/events/${enc(alvo)}`)
    const inicioMae = (mae?.start?.dateTime ?? mae?.start?.date ?? d.data).slice(0, 10)
    Object.assign(c, quando({ ...d, data: inicioMae }))
  } else if (data?.serie_id) delete c.recurrence // uma ocorrência não tem regra própria
  if (d.convidados) { // mantém quem já estava (com a resposta dada) e o próprio dono
    const atual = await ctx.g(`/calendars/${enc(agendaId)}/events/${enc(alvo)}`) as Gevento
    const antes = new Map((atual.attendees ?? []).map(a => [a.email?.toLowerCase(), a]))
    c.attendees = [...(atual.attendees ?? []).filter(a => a.self), ...d.convidados.map(email => antes.get(email.toLowerCase()) ?? { email })]
  }
  await ctx.g(`/calendars/${enc(agendaId)}/events/${enc(alvo)}?conferenceDataVersion=1&sendUpdates=all`, { method: 'PATCH', body: JSON.stringify(c) })
  await ressincronizar(userId, agendaId)
}

/** Arrastar na grade: muda só o horário (ou o dia), sem tocar no resto do evento. */
export async function moverEvento(userId: string, agendaId: string, googleId: string, data: string, hora: number | null, duracaoMin: number, diaFim?: string) {
  const ctx = await contexto(userId)
  const c = quando({ titulo: '', data, hora, duracaoMin, diaFim })
  await ctx.g(`/calendars/${enc(agendaId)}/events/${enc(googleId)}?sendUpdates=all`, { method: 'PATCH', body: JSON.stringify(c) })
  await ressincronizar(userId, agendaId)
}

export async function apagarEvento(userId: string, agendaId: string, googleId: string, serie: boolean) {
  const ctx = await contexto(userId)
  let alvo = googleId
  if (serie) {
    const { data } = await ctx.admin.from('eventos').select('serie_id').eq('user_id', userId).eq('agenda_id', agendaId).eq('google_id', googleId).single()
    alvo = data?.serie_id ?? googleId
  }
  await ctx.g(`/calendars/${enc(agendaId)}/events/${enc(alvo)}?sendUpdates=all`, { method: 'DELETE' })
  await ressincronizar(userId, agendaId)
}

export async function responderConvite(userId: string, agendaId: string, googleId: string, resposta: 'accepted' | 'tentative' | 'declined') {
  const ctx = await contexto(userId)
  const e = await ctx.g(`/calendars/${enc(agendaId)}/events/${enc(googleId)}`) as Gevento
  const attendees = (e.attendees ?? []).map(a => a.self ? { ...a, responseStatus: resposta } : a)
  await ctx.g(`/calendars/${enc(agendaId)}/events/${enc(googleId)}?sendUpdates=all`, { method: 'PATCH', body: JSON.stringify({ attendees }) })
  await ctx.admin.from('eventos').update({ minha_resposta: resposta }).eq('user_id', userId).eq('agenda_id', agendaId).eq('google_id', googleId)
}

// ---------- Tarefas marcadas "no Google" ----------

type TarefaGoogle = { id: string; titulo: string; data: string | null; hora: string | null; notas: string | null; concluida_em: string | null; no_google: boolean; google_agenda_id: string | null; google_evento_id: string | null }

/** Cria, atualiza ou tira do Google o evento-espelho de uma tarefa. Devolve os ids a gravar na tarefa. */
export async function espelharTarefa(userId: string, t: TarefaGoogle, apagar = false) {
  const ctx = await contexto(userId)
  const caminho = (agenda: string, id = '') => `/calendars/${enc(agenda)}/events${id ? '/' + enc(id) : ''}`
  if (apagar || !t.no_google || !t.data) {
    if (t.google_evento_id && t.google_agenda_id) await ctx.g(caminho(t.google_agenda_id, t.google_evento_id), { method: 'DELETE' }).catch(() => null)
    return { google_agenda_id: null, google_evento_id: null }
  }
  const { data: principal } = await ctx.admin.from('agendas').select('google_id').eq('user_id', userId).eq('principal', true).maybeSingle()
  const agenda = t.google_agenda_id ?? principal?.google_id ?? 'primary'
  const [h, m] = (t.hora ?? '').split(':').map(Number)
  const c = {
    summary: `${t.concluida_em ? '✔ ' : ''}${t.titulo}`, description: t.notas ?? '',
    ...quando({ titulo: t.titulo, data: t.data, hora: t.hora ? h * 60 + m : null, duracaoMin: 30 }),
    extendedProperties: { private: { nucleus_tarefa: t.id } },
    reminders: { useDefault: false, overrides: [] }, // o lembrete da tarefa vem do Nucleus
  }
  const r = t.google_evento_id
    ? await ctx.g(caminho(agenda, t.google_evento_id), { method: 'PATCH', body: JSON.stringify(c) })
    : await ctx.g(caminho(agenda), { method: 'POST', body: JSON.stringify(c) })
  return { google_agenda_id: agenda, google_evento_id: r?.id ?? t.google_evento_id }
}
