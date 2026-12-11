'use server'
// Ações da Agenda e das Tarefas. Dados do Nucleus passam pelo RLS (cliente do usuário);
// o Google é chamado com o token guardado em integracoes.
import { revalidatePath } from 'next/cache'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { proximaData } from '@/lib/linguagem'
import type { Tarefa } from '@/lib/agenda'
import {
  alterarEvento, apagarEvento as apagarNoGoogle, criarEvento, espelharTarefa, responderConvite as responderNoGoogle,
  sincronizarAgenda, type DadosEvento,
} from '@/lib/agenda-google'
import { ehIcs, sincronizarIcs, sincronizarUmaIcs } from '@/lib/agenda-ics'
import { linkIcs } from '@/lib/ics'

type Resultado = { erro?: string }

async function usuario() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) throw new Error('Sessão expirada; entre de novo.')
  return { supabase, userId: data.claims.sub }
}

async function tentar(f: () => Promise<unknown>): Promise<Resultado> {
  try { await f(); return {} } catch (e) { return { erro: (e as Error).message } } finally { revalidatePath('/', 'layout') }
}

// ---------- Tarefas ----------

export type DadosTarefa = Omit<Tarefa, 'id' | 'concluida_em'> & { id?: string }

const CAMPOS_TAREFA = ['titulo', 'data', 'hora', 'prazo', 'importante', 'repeticao', 'lembrete_min', 'notas', 'anexo_url', 'vinculo', 'lista_id', 'no_google'] as const

/** Atualiza o espelho no Google se a tarefa estiver (ou estava) lá. Falha do Google não perde a tarefa. */
async function espelhar(userId: string, id: string) {
  const supabase = await supabaseServidor()
  const { data: t } = await supabase.from('tarefas').select('*').eq('id', id).single()
  if (!t || (!t.no_google && !t.google_evento_id)) return
  const ids = await espelharTarefa(userId, t)
  await supabase.from('tarefas').update(ids).eq('id', id)
}

export async function salvarTarefa(d: DadosTarefa) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    if (!d.titulo?.trim()) throw new Error('Escreva um título.')
    const linha: Record<string, unknown> = Object.fromEntries(CAMPOS_TAREFA.map(k => [k, d[k] ?? null]))
    linha.titulo = d.titulo.trim()
    linha.importante = Boolean(d.importante); linha.no_google = Boolean(d.no_google)
    if (!linha.data) linha.hora = null
    const r = d.id
      ? await supabase.from('tarefas').update({ ...linha, atualizado_em: new Date().toISOString() }).eq('id', d.id).select('id').single()
      : await supabase.from('tarefas').insert(linha).select('id').single()
    if (r.error) throw new Error(r.error.message)
    await espelhar(userId, r.data.id).catch(e => { throw new Error(`Tarefa salva, mas o Google falhou: ${(e as Error).message}`) })
  })
}

export async function concluirTarefa(id: string, feita: boolean) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const { data: t, error } = await supabase.from('tarefas').select('*').eq('id', id).single()
    if (error) throw new Error(error.message)
    if (feita) {
      let proxima: string | null = null
      if (t.repeticao && t.data) { // a próxima ocorrência nasce ao concluir esta
        const nova = Object.fromEntries(CAMPOS_TAREFA.map(k => [k, t[k]]))
        const { data: n } = await supabase.from('tarefas').insert({ ...nova, data: proximaData(t.data, t.repeticao) }).select('id').single()
        proxima = n?.id ?? null
        if (proxima) await espelhar(userId, proxima).catch(() => null)
      }
      await supabase.from('tarefas').update({ concluida_em: new Date().toISOString(), proxima_id: proxima }).eq('id', id)
    } else {
      if (t.proxima_id) { // reabrir desfaz a ocorrência criada, se ainda não foi concluída
        const { data: p } = await supabase.from('tarefas').select('*').eq('id', t.proxima_id).maybeSingle()
        if (p && !p.concluida_em) {
          if (p.google_evento_id) await espelharTarefa(userId, p, true).catch(() => null)
          await supabase.from('tarefas').delete().eq('id', p.id)
        }
      }
      await supabase.from('tarefas').update({ concluida_em: null, proxima_id: null }).eq('id', id)
    }
    await espelhar(userId, id).catch(() => null)
  })
}

export async function moverTarefa(id: string, data: string | null, hora: string | null) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const { error } = await supabase.from('tarefas').update({ data, hora: data ? hora : null, atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(error.message)
    await espelhar(userId, id).catch(() => null)
  })
}

export async function apagarTarefa(id: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const { data: t } = await supabase.from('tarefas').select('*').eq('id', id).single()
    if (t?.google_evento_id) await espelharTarefa(userId, t, true).catch(() => null)
    const { error } = await supabase.from('tarefas').delete().eq('id', id)
    if (error) throw new Error(error.message)
  })
}

// ---------- Listas ----------

export async function salvarLista(nome: string, cor: string, id?: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!nome.trim()) throw new Error('Dê um nome à lista.')
    const r = id ? await supabase.from('listas').update({ nome: nome.trim(), cor }).eq('id', id) : await supabase.from('listas').insert({ nome: nome.trim(), cor })
    if (r.error) throw new Error(r.error.message)
  })
}

export async function apagarLista(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const { error } = await supabase.from('listas').delete().eq('id', id) // tarefas ficam, sem lista
    if (error) throw new Error(error.message)
  })
}

// ---------- Eventos (Google) ----------

export async function salvarEvento(agendaId: string, d: DadosEvento, googleId?: string, serie = false) {
  return tentar(async () => {
    const { userId } = await usuario()
    if (!d.titulo?.trim()) throw new Error('Escreva um título.')
    if (googleId) await alterarEvento(userId, agendaId, googleId, d, serie)
    else await criarEvento(userId, agendaId, d)
  })
}

export async function apagarEvento(agendaId: string, googleId: string, serie: boolean) {
  return tentar(async () => { const { userId } = await usuario(); await apagarNoGoogle(userId, agendaId, googleId, serie) })
}

export async function responderConvite(agendaId: string, googleId: string, resposta: 'accepted' | 'tentative' | 'declined') {
  return tentar(async () => { const { userId } = await usuario(); await responderNoGoogle(userId, agendaId, googleId, resposta) })
}

/** Ao abrir a Agenda: sincroniza se a última foi há mais de 2 minutos (Google e agendas .ics). */
export async function sincronizar(forcar = false) {
  return tentar(async () => {
    const { userId } = await usuario()
    const admin = supabaseAdmin()
    const recente = (em: string | null | undefined) => !forcar && em && Date.now() - new Date(em).getTime() < 120_000
    const [{ data }, { data: ics }] = await Promise.all([
      admin.from('integracoes').select('google_escopos, agenda_sincronizada_em').eq('user_id', userId).maybeSingle(),
      admin.from('agendas').select('ics_em').eq('user_id', userId).not('ics_url', 'is', null).eq('ligada', true),
    ])
    const erros: string[] = []
    await Promise.all([
      data?.google_escopos?.includes('calendar.events') && !recente(data.agenda_sincronizada_em) ? sincronizarAgenda(userId).catch(e => erros.push((e as Error).message)) : null,
      ics?.length && !ics.every(a => recente(a.ics_em)) ? sincronizarIcs(userId).catch(e => erros.push((e as Error).message)) : null,
    ])
    if (erros.length) throw new Error(erros.join(' · '))
  })
}

export async function ligarAgenda(googleId: string, ligada: boolean) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    await supabase.from('agendas').update({ ligada }).eq('google_id', googleId)
    if (ehIcs(googleId)) await sincronizarIcs(userId)
    else await sincronizarAgenda(userId)
  })
}

// ---------- Agendas por link .ics (trabalho) ----------

/** Liga um calendário pelo link .ics (só leitura). Confere o link baixando na hora: se não abrir, nada é salvo. */
export async function adicionarAgendaIcs(nome: string, url: string, cor: string) {
  return tentar(async () => {
    const { supabase, userId } = await usuario()
    const link = linkIcs(url)
    const id = `ics:${crypto.randomUUID().slice(0, 12)}`
    const { error } = await supabase.from('agendas').insert({
      google_id: id, nome: nome.trim().slice(0, 60) || 'Trabalho', cor: /^#[0-9a-f]{6}$/i.test(cor) ? cor : '#b8c4ff',
      ligada: true, principal: false, pode_editar: false, ics_url: link,
    })
    if (error) throw new Error(error.message.includes('ics_url') ? 'Rode a migração 0013_agenda_trabalho.sql no Supabase primeiro.' : error.message)
    try { await sincronizarUmaIcs(userId, id, link) } catch (e) {
      await supabase.from('agendas').delete().eq('google_id', id)
      throw e
    }
  })
}

export async function apagarAgendaIcs(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!ehIcs(id)) throw new Error('Só dá para tirar daqui as agendas por link.')
    await supabase.from('agendas').delete().eq('google_id', id) // os eventos saem junto (cascade)
  })
}

// ---------- Preferências e aniversários ----------

export async function salvarPreferencia(campo: 'camadas' | 'avisos', valor: Record<string, boolean>) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const { error } = await supabase.from('preferencias').upsert({ [campo]: valor, atualizado_em: new Date().toISOString() })
    if (error) throw new Error(error.message)
  })
}

export async function salvarAniversario(nome: string, aniversario: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!nome.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(aniversario)) throw new Error('Nome e data, por favor.')
    const { error } = await supabase.from('pessoas').insert({ nome: nome.trim(), aniversario })
    if (error) throw new Error(error.message)
  })
}

export async function apagarAniversario(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const { error } = await supabase.from('pessoas').update({ aniversario: null }).eq('id', id)
    if (error) throw new Error(error.message)
  })
}
