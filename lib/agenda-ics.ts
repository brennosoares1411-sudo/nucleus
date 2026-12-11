// Agendas por link .ics (ex.: calendário do trabalho), só leitura. Vivem na mesma tabela `agendas` (id "ics:…")
// e enchem o mesmo espelho `eventos`: Agenda, Início, busca e lembretes já as enxergam sem mudar nada.
import { supabaseAdmin } from '@/lib/supabase/server'
import { somarDias } from '@/lib/linguagem'
import { lerIcs } from '@/lib/ics'

export const ehIcs = (id: string) => id.startsWith('ics:')
const MAX_BYTES = 8 * 1024 * 1024

async function baixar(url: string) {
  const r = await fetch(url, { headers: { Accept: 'text/calendar, */*', 'User-Agent': 'Nucleus/1.0 (calendario)' }, redirect: 'follow', signal: AbortSignal.timeout(20000), cache: 'no-store' })
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 || r.status === 404 ? `O link não abriu (${r.status}). Gere o link de novo e troque aqui.` : `O servidor do calendário respondeu ${r.status}.`)
  const texto = await r.text()
  if (texto.length > MAX_BYTES) throw new Error('Calendário grande demais.')
  if (!texto.includes('BEGIN:VCALENDAR')) throw new Error('Esse link não é um calendário .ics (abre uma página, não o arquivo).')
  return texto
}

/** Baixa e espelha uma agenda .ics: 60 dias para trás, 1 ano para a frente. */
export async function sincronizarUmaIcs(userId: string, agendaId: string, url: string) {
  const admin = supabaseAdmin()
  const agora = new Date().toISOString(), hoje = agora.slice(0, 10)
  try {
    const eventos = lerIcs(await baixar(url), `${somarDias(hoje, -60)}T00:00:00Z`, `${somarDias(hoje, 366)}T00:00:00Z`)
    const linhas = eventos.map(e => ({ ...e, user_id: userId, agenda_id: agendaId, cor: null, minha_resposta: null, convidados: null, lembrete_min: null, link: null, sincronizado_em: agora }))
    for (let i = 0; i < linhas.length; i += 500) {
      const { error } = await admin.from('eventos').upsert(linhas.slice(i, i + 500))
      if (error) throw new Error(error.message)
    }
    await admin.from('eventos').delete().eq('user_id', userId).eq('agenda_id', agendaId).lt('sincronizado_em', agora)
    await admin.from('agendas').update({ ics_erro: null, ics_em: agora }).eq('user_id', userId).eq('google_id', agendaId)
    return eventos.length
  } catch (e) {
    await admin.from('agendas').update({ ics_erro: (e as Error).message.slice(0, 300) }).eq('user_id', userId).eq('google_id', agendaId)
    throw e
  }
}

/** Todas as agendas .ics do usuário: as ligadas sincronizam; as desligadas ficam sem eventos. */
export async function sincronizarIcs(userId: string) {
  const admin = supabaseAdmin()
  const { data } = await admin.from('agendas').select('google_id, ics_url, ligada').eq('user_id', userId).not('ics_url', 'is', null)
  const erros: string[] = []
  for (const a of data ?? []) {
    if (!a.ligada) { await admin.from('eventos').delete().eq('user_id', userId).eq('agenda_id', a.google_id); continue }
    await sincronizarUmaIcs(userId, a.google_id, a.ics_url!).catch(e => erros.push((e as Error).message))
  }
  if (erros.length) throw new Error(erros.join(' · '))
}
