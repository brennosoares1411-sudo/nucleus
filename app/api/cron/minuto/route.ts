import { supabaseAdmin } from '@/lib/supabase/server'
import { enviarAviso } from '@/lib/avisos'
import { sincronizarAgenda } from '@/lib/agenda-google'
import { OFFSET } from '@/lib/agenda'
import { hojeSP } from '@/lib/linguagem'
import { alertasDoDia } from '@/lib/financas-alertas'
import { diasEntre, frescor } from '@/lib/casa'
import { sugestaoDoDia } from '@/lib/guarda-roupa-dados'
import { proximoAniversario } from '@/lib/mundo'
import { avisosDeCultura } from '@/lib/cultura-dados'

// Chamada a cada minuto pelo Supabase (pg_cron + pg_net, ver supabase/migrations/0003_relogio.sql).
// Manda os lembretes que venceram e, a cada 10 minutos, sincroniza o Google Agenda.
const TOLERANCIA = 5 * 60_000 // se um minuto falhar, o próximo ainda manda

export async function POST(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new Response('Não autorizado', { status: 401 })
  const admin = supabaseAdmin()
  const agora = Date.now()
  const resultado: Record<string, unknown> = {}

  const { data: usuarios } = await admin.from('push_inscricoes').select('user_id')
  for (const userId of new Set((usuarios ?? []).map(u => u.user_id))) {
    const { data: pref } = await admin.from('preferencias').select('avisos').eq('user_id', userId).maybeSingle()
    const avisos = (pref?.avisos ?? {}) as Record<string, boolean>
    const pendentes: { chave: string; quando: number; titulo: string; corpo: string; url: string }[] = []

    if (avisos.compromissos !== false) {
      const { data: ligadas } = await admin.from('agendas').select('google_id').eq('user_id', userId).eq('ligada', true)
      const { data: eventos } = await admin.from('eventos').select('agenda_id, google_id, titulo, inicio, local, lembrete_min, minha_resposta')
        .eq('user_id', userId).in('agenda_id', (ligadas ?? []).map(a => a.google_id))
        .gte('inicio', new Date(agora - TOLERANCIA).toISOString()).lte('inicio', new Date(agora + 1441 * 60_000).toISOString())
      for (const e of eventos ?? []) {
        if (e.minha_resposta === 'declined') continue
        const inicio = new Date(e.inicio).getTime()
        const antes = e.lembrete_min ?? 10
        pendentes.push({ chave: `e:${e.agenda_id}:${e.google_id}:${e.inicio}:${antes}`, quando: inicio - antes * 60_000, titulo: e.titulo,
          corpo: `${antes ? `Em ${antes >= 60 ? `${antes / 60} h` : `${antes} min`}` : 'Agora'} · ${horaSP(inicio)}${e.local ? ` · ${e.local}` : ''}`, url: `/?d=${hojeSP(new Date(e.inicio)).data}&v=dia` })
      }
    }
    if (avisos.tarefas !== false) {
      const hoje = new Date(agora - 3 * 3600_000).toISOString().slice(0, 10)
      const { data: tarefas } = await admin.from('tarefas').select('id, titulo, data, hora, lembrete_min')
        .eq('user_id', userId).is('concluida_em', null).not('hora', 'is', null).gte('data', hoje).lte('data', new Date(agora + 2 * 864e5).toISOString().slice(0, 10))
      for (const t of tarefas ?? []) {
        const inicio = new Date(`${t.data}T${t.hora}${OFFSET}`).getTime()
        const antes = t.lembrete_min ?? 0
        pendentes.push({ chave: `t:${t.id}:${t.data}:${t.hora}:${antes}`, quando: inicio - antes * 60_000, titulo: t.titulo,
          corpo: `Tarefa · ${horaSP(inicio)}`, url: '/' })
      }
    }

    // Às 9h: alertas de Finanças (fatura, fixa, orçamento, assinatura mais cara, gasto fora do padrão).
    const sp0 = hojeSP(new Date(agora))
    if (avisos.financas !== false && sp0.minuto >= 9 * 60 && sp0.minuto < 9 * 60 + 5) {
      try { for (const a of await alertasDoDia(admin, userId, sp0.data)) pendentes.push({ ...a, quando: agora }) } catch (e) { resultado[`fin:${userId}`] = (e as Error).message }
    }

    // Às 9h, um resumo só da Casa: rotinas atrasadas e o que vence no estoque hoje ou amanhã.
    if (avisos.casa !== false && sp0.minuto >= 9 * 60 && sp0.minuto < 9 * 60 + 5) {
      const [{ data: rot }, { data: est }] = await Promise.all([
        admin.from('rotinas').select('nome, cada, ultima').eq('user_id', userId),
        admin.from('estoque').select('nome, validade').eq('user_id', userId).gt('quantidade', 0).not('validade', 'is', null).lte('validade', new Date(Date.parse(`${sp0.data}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)),
      ])
      const atrasadas = (rot ?? []).filter(r => frescor(r.cada, r.ultima, sp0.data).estado === 'atrasada').map(r => r.nome.toLowerCase())
      const vence = (est ?? []).map(e => { const n = diasEntre(sp0.data, e.validade); return `${e.nome.toLowerCase()} ${n < 0 ? 'venceu' : n === 0 ? 'vence hoje' : 'vence amanhã'}` })
      const partes = [atrasadas.length && `Atrasada: ${atrasadas.slice(0, 3).join(', ')}${atrasadas.length > 3 ? ` e mais ${atrasadas.length - 3}` : ''}`, vence.length && `${vence.slice(0, 3).join(', ')}${vence.length > 3 ? '…' : ''}`].filter(Boolean)
      if (partes.length) pendentes.push({ chave: `casa:${sp0.data}`, quando: agora, titulo: 'Casa', corpo: partes.join(' · '), url: atrasadas.length ? '/casa' : '/compras?aba=estoque' })
    }

    // Às 9h: quem faz aniversário hoje.
    if (avisos.aniversarios !== false && sp0.minuto >= 9 * 60 && sp0.minuto < 9 * 60 + 5) {
      const { data: gente } = await admin.from('pessoas').select('id, nome, aniversario').eq('user_id', userId).not('aniversario', 'is', null)
      for (const p of gente ?? []) {
        const a = proximoAniversario(p.aniversario, sp0.data)
        if (a.faltam === 0) pendentes.push({ chave: `aniv:${p.id}:${sp0.data}`, quando: agora, titulo: `Hoje é aniversário de ${p.nome}`, corpo: a.idade ? `${a.idade} anos` : 'Mande os parabéns', url: `/pessoas?p=${p.id}` })
      }
    }

    // Às 9h: série com episódio novo.
    if (sp0.minuto >= 9 * 60 && sp0.minuto < 9 * 60 + 5) {
      try { for (const a of await avisosDeCultura(admin, userId, sp0.data, avisos)) pendentes.push({ ...a, quando: agora }) } catch (e) { resultado[`cultura:${userId}`] = (e as Error).message }
    }

    // Às 7h: clima e o look sugerido (só com peças cadastradas e se ainda não registrou o de hoje).
    if (avisos.look !== false && sp0.minuto >= 7 * 60 && sp0.minuto < 7 * 60 + 5) {
      try {
        const d = await sugestaoDoDia(admin, userId, sp0.data)
        if (d.sugestao.length && !d.usadoHoje) {
          const c = d.clima, camada = d.sugestao.find(x => x.vaga === 'camada')
          pendentes.push({ chave: `look:${sp0.data}`, quando: agora, url: '/guarda-roupa',
            titulo: c ? `Hoje: ${c.min}°–${c.max}°${c.chuva >= 50 ? `, chuva${c.chuvaHora ? ` às ${c.chuvaHora}` : ''}` : ''}` : 'Look de hoje',
            corpo: `${d.sugestao.filter(x => ['cima', 'baixo', 'pes'].includes(x.vaga)).map(x => x.peca.nome).join(' + ')}${camada ? `. Leve ${camada.peca.nome.toLowerCase()}.` : '.'}` })
        }
      } catch (e) { resultado[`look:${userId}`] = (e as Error).message }
    }

    // Às 8h: resumo do dia (compromissos, tarefas e aniversários), numa notificação só.
    if (avisos.resumo !== false && sp0.minuto >= 8 * 60 && sp0.minuto < 8 * 60 + 5) {
      try {
        const [{ data: ligadas }, { data: tf }, { data: gente }] = await Promise.all([
          admin.from('agendas').select('google_id').eq('user_id', userId).eq('ligada', true),
          admin.from('tarefas').select('titulo').eq('user_id', userId).is('concluida_em', null).eq('data', sp0.data),
          admin.from('pessoas').select('nome, aniversario').eq('user_id', userId).not('aniversario', 'is', null),
        ])
        const { data: ev } = await admin.from('eventos').select('titulo, inicio, minha_resposta').eq('user_id', userId).in('agenda_id', (ligadas ?? []).map(a => a.google_id))
          .gte('inicio', `${sp0.data}T00:00:00${OFFSET}`).lt('inicio', `${sp0.data}T23:59:59${OFFSET}`).order('inicio')
        const eventos = (ev ?? []).filter(e => e.minha_resposta !== 'declined')
        const aniv = (gente ?? []).filter(p => proximoAniversario(p.aniversario, sp0.data).faltam === 0).map(p => p.nome)
        const partes = [
          eventos.length && `${eventos.length} compromisso${eventos.length > 1 ? 's' : ''} (${horaSP(Date.parse(eventos[0].inicio))} ${eventos[0].titulo})`,
          tf?.length && `${tf.length} tarefa${tf.length > 1 ? 's' : ''} para hoje`,
          aniv.length && `aniversário: ${aniv.slice(0, 2).join(', ')}`,
        ].filter(Boolean)
        pendentes.push({ chave: `resumo:${sp0.data}`, quando: agora, titulo: 'Bom dia! Seu dia', corpo: partes.length ? partes.join(' · ') : 'Dia livre: nada marcado.', url: '/' })
      } catch (e) { resultado[`resumo:${userId}`] = (e as Error).message }
    }

    // Às 21h, só em dia sem nenhum lançamento: lembra de anotar os gastos.
    const sp = hojeSP(new Date(agora))
    if (avisos.gastos !== false && sp.minuto >= 21 * 60 && sp.minuto < 21 * 60 + 5) {
      const { count } = await admin.from('transacoes').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('criado_em', `${sp.data}T00:00:00${OFFSET}`)
      if (!count) pendentes.push({ chave: `g:${sp.data}`, quando: agora, titulo: 'Algum gasto hoje?', corpo: 'Toque e escreva, por exemplo: "mercado 87,50 nubank".', url: '/financas?lancar=1' })
    }

    const vencidos = pendentes.filter(p => p.quando <= agora && p.quando > agora - TOLERANCIA)
    let enviados = 0
    for (const p of vencidos) {
      // A linha em avisos_enviados é a trava: se já existe, outro minuto já mandou.
      const { error } = await admin.from('avisos_enviados').insert({ user_id: userId, chave: p.chave })
      if (error) continue
      enviados += await enviarAviso(userId, { titulo: p.titulo, corpo: p.corpo, url: p.url, tag: p.chave })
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
