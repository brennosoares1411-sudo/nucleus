import { supabaseAdmin } from '@/lib/supabase/server'
import { EMOJI, enviarAviso } from '@/lib/avisos'
import { sincronizarAgenda } from '@/lib/agenda-google'
import { OFFSET } from '@/lib/agenda'
import { hojeSP } from '@/lib/linguagem'
import { montarAvisoManha } from '@/lib/aviso-manha'

// Chamada a cada minuto pelo Supabase (pg_cron + pg_net, ver supabase/migrations/0003_relogio.sql).
// Manda os lembretes que venceram e, a cada 10 minutos, sincroniza o Google Agenda.
const TOLERANCIA = 5 * 60_000 // se um minuto falhar, o próximo ainda manda
const MANHA = 7 * 60 + 30 // aviso da manhã às 7h30

export async function POST(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new Response('Não autorizado', { status: 401 })
  const admin = supabaseAdmin()
  const agora = Date.now()
  const resultado: Record<string, unknown> = {}

  const { data: usuarios } = await admin.from('push_inscricoes').select('user_id')
  for (const userId of new Set((usuarios ?? []).map(u => u.user_id))) {
    const { data: pref } = await admin.from('preferencias').select('avisos').eq('user_id', userId).maybeSingle()
    const avisos = (pref?.avisos ?? {}) as Record<string, boolean>
    const pendentes: { chave: string; quando: number; titulo: string; corpo: string; url: string; validade?: number }[] = []

    if (avisos.compromissos !== false) {
      const { data: ligadas } = await admin.from('agendas').select('google_id').eq('user_id', userId).eq('ligada', true)
      const { data: eventos } = await admin.from('eventos').select('agenda_id, google_id, titulo, inicio, local, lembrete_min, minha_resposta')
        .eq('user_id', userId).in('agenda_id', (ligadas ?? []).map(a => a.google_id))
        .gte('inicio', new Date(agora - TOLERANCIA).toISOString()).lte('inicio', new Date(agora + 1441 * 60_000).toISOString())
      for (const e of eventos ?? []) {
        if (e.minha_resposta === 'declined') continue
        const inicio = new Date(e.inicio).getTime()
        const antes = e.lembrete_min ?? 10
        pendentes.push({ chave: `e:${e.agenda_id}:${e.google_id}:${e.inicio}:${antes}`, quando: inicio - antes * 60_000, titulo: `${EMOJI.agenda} ${e.titulo}`,
          corpo: `${antes ? `Em ${antes >= 60 ? `${antes / 60} h` : `${antes} min`}, às ${horaSP(inicio)}` : `Agora, ${horaSP(inicio)}`}${e.local ? `\n📍 ${e.local}` : ''}`,
          url: `/?d=${hojeSP(new Date(e.inicio)).data}&v=dia`, validade: (inicio - agora) / 1000 + 30 * 60 })
      }
    }
    if (avisos.tarefas !== false) {
      const hoje = new Date(agora - 3 * 3600_000).toISOString().slice(0, 10)
      const { data: tarefas } = await admin.from('tarefas').select('id, titulo, data, hora, lembrete_min')
        .eq('user_id', userId).is('concluida_em', null).not('hora', 'is', null).gte('data', hoje).lte('data', new Date(agora + 2 * 864e5).toISOString().slice(0, 10))
      for (const t of tarefas ?? []) {
        const inicio = new Date(`${t.data}T${t.hora}${OFFSET}`).getTime()
        const antes = t.lembrete_min ?? 0
        pendentes.push({ chave: `t:${t.id}:${t.data}:${t.hora}:${antes}`, quando: inicio - antes * 60_000, titulo: `${EMOJI.tarefa} ${t.titulo}`,
          corpo: `${antes ? `Às ${horaSP(inicio)}` : 'Agora'} · toque para concluir ou adiar`, url: `/aviso/tarefa/${t.id}`, validade: 12 * 3600 })
      }
    }

    // Blocos de estudo planejados com hora (Estudos, E6): aviso na hora marcada. Sem a migração 0036, nada.
    if (avisos.estudos !== false) {
      const hojeE = hojeSP(new Date(agora)).data
      const { data: blocos } = await admin.from('estudos_blocos').select('id, data, hora, minutos, curso_id, estudos_cursos(titulo)')
        .eq('user_id', userId).eq('data', hojeE).not('hora', 'is', null)
      for (const b of blocos ?? []) {
        const inicio = new Date(`${b.data}T${String(b.hora).slice(0, 5)}:00${OFFSET}`).getTime()
        const curso = (b.estudos_cursos as unknown as { titulo: string } | null)?.titulo ?? 'Estudos'
        pendentes.push({ chave: `eb:${b.id}:${b.data}:${b.hora}`, quando: inicio, titulo: `${EMOJI.estudos} Hora de estudar: ${curso}`,
          corpo: `${b.minutos} min planejados · toque para continuar`, url: '/estudos', validade: 2 * 3600 })
      }
    }

    // Às 7h30: o aviso da manhã, um só (dia, clima, agenda, aniversários, Finanças, Casa, look e séries).
    const sp0 = hojeSP(new Date(agora))
    if (sp0.minuto >= MANHA && sp0.minuto < MANHA + 5) {
      const { error: jaFoi } = await admin.from('avisos_enviados').insert({ user_id: userId, chave: `manha:${sp0.data}` })
      if (!jaFoi) {
        const erros: Record<string, string> = {}
        const m = await montarAvisoManha(admin, userId, sp0.data, avisos, erros)
        if (Object.keys(erros).length) resultado[`manha:${userId}`] = erros
        // Alerta que já saiu num dia anterior (orçamento do mês, assinatura mais cara) não volta.
        const linhas = []
        for (const l of m.linhas) if (!l.chave || !(await admin.from('avisos_enviados').insert({ user_id: userId, chave: l.chave })).error) linhas.push(l)
        if (linhas.length) await enviarAviso(userId, { titulo: m.titulo, corpo: linhas.map(l => l.texto).join('\n'), url: linhas.length === 1 ? linhas[0].url : '/', tag: `manha:${sp0.data}`, validade: 6 * 3600 })
      }
    }

    // Às 21h, só em dia sem nenhum lançamento: lembra de anotar os gastos.
    const sp = hojeSP(new Date(agora))
    if (avisos.gastos !== false && sp.minuto >= 21 * 60 && sp.minuto < 21 * 60 + 5) {
      const { count } = await admin.from('transacoes').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('criado_em', `${sp.data}T00:00:00${OFFSET}`)
      if (!count) pendentes.push({ chave: `g:${sp.data}`, quando: agora, titulo: `${EMOJI.gasto} Algum gasto hoje?`, corpo: 'Toque e escreva, por exemplo: "mercado 87,50 nubank".', url: '/financas?lancar=1', validade: 3 * 3600 })
    }

    const vencidos = pendentes.filter(p => p.quando <= agora && p.quando > agora - TOLERANCIA)
    let enviados = 0
    for (const p of vencidos) {
      // A linha em avisos_enviados é a trava: se já existe, outro minuto já mandou.
      const { error } = await admin.from('avisos_enviados').insert({ user_id: userId, chave: p.chave })
      if (error) continue
      enviados += await enviarAviso(userId, { titulo: p.titulo, corpo: p.corpo, url: p.url, tag: p.chave, validade: p.validade, urgente: /^[et]:/.test(p.chave) })
    }
    resultado[userId] = { vencidos: vencidos.length, enviados }
  }

  // Limpeza das travas antigas (mais de 40 dias: o alerta de orçamento vale pelo mês inteiro).
  await admin.from('avisos_enviados').delete().lt('enviado_em', new Date(agora - 40 * 864e5).toISOString())

  if (new Date(agora).getUTCMinutes() % 10 === 0) {
    const { data } = await admin.from('integracoes').select('user_id').like('google_escopos', '%calendar.events%')
    for (const i of data ?? []) await sincronizarAgenda(i.user_id).catch(e => { resultado[`sync:${i.user_id}`] = (e as Error).message })
  }
  return Response.json({ ok: true, ...resultado })
}

const horaSP = (ms: number) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(ms)
