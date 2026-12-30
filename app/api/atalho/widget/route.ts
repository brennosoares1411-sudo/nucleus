import { juntarPratos } from '@/lib/casa'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave } from '@/lib/atalho'
import { hojeSP } from '@/lib/linguagem'
import { OFFSET } from '@/lib/agenda'
import { carregarMes, saldos } from '@/lib/financas-dados'
import { sugestaoDoDia } from '@/lib/guarda-roupa-dados'
import { DIAS_CURTOS, LETRAS, planoEfetivo, proximosTreinos, type PrefTreinoPlano, type Rotina } from '@/lib/treino-plano'

// Widget grande do iPhone (Scriptable, com a chave de Ajustes): um JSON só com o dia inteiro.
// Cada bloco falha sozinho: se um der erro, vem null e o resto continua.
const seguro = async <T,>(f: () => Promise<T>): Promise<T | null> => { try { return await f() } catch { return null } }
const hhmm = (ms: number) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms)
const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const REFEICAO: Record<string, string> = { cafe: 'Café', lanche_manha: 'Lan.', almoco: 'Alm.', lanche: 'Lan.', jantar: 'Jan.', ceia: 'Ceia', extra: 'Extra' }

export async function GET(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const db = supabaseAdmin(), u = dono.userId
  const { data: hoje, minuto } = hojeSP()
  const d = new Date(`${hoje}T12:00:00Z`)

  const [banco, treino, agenda, cardapio, look, compras] = await Promise.all([
    seguro(() => bancoDe(db, u, hoje)), seguro(() => treinoDe(db, hoje)), seguro(() => agendaDe(db, u, hoje, minuto)),
    seguro(() => cardapioDe(db, u, hoje)), seguro(() => lookDe(db, u, hoje)), seguro(() => comprasDe(db, u)),
  ])
  return Response.json({
    dia: { semana: SEMANA[d.getUTCDay()], num: d.getUTCDate(), mes: MESES[d.getUTCMonth()] },
    clima: look?.clima ?? null, banco, treino, agenda, cardapio, look: look ? { pecas: look.pecas } : null, compras,
  }, { headers: { 'Cache-Control': 'no-store' } })
}

async function bancoDe(db: SupabaseClient, u: string, hoje: string) {
  const ctx = await carregarMes(db, u, hoje)
  const s = await saldos(db, u, ctx.contas, hoje)
  const soma = (tipos: string[]) => {
    const l = ctx.contas.filter(c => tipos.includes(c.tipo) && s[c.id]?.rotulo !== 'sem saldo')
    return l.length ? Math.round(l.reduce((t, c) => t + s[c.id].valor, 0) * 100) / 100 : null
  }
  return { corrente: soma(['corrente']), vr: soma(['vr']) }
}

async function treinoDe(db: SupabaseClient, hoje: string) {
  const [{ data: pref }, { data: rot }, { data: feitos }] = await Promise.all([
    db.from('preferencias').select('treino').maybeSingle(),
    db.from('hevy_rotinas').select('hevy_id, titulo, pasta, exercicios'),
    db.from('treinos').select('titulo, inicio').gte('inicio', `${new Date(Date.parse(`${hoje}T12:00:00Z`) - 10 * 864e5).toISOString().slice(0, 10)}T00:00:00-03:00`),
  ])
  const rotinas: Rotina[] = (rot ?? []).map(r => ({ id: r.hevy_id, titulo: r.titulo, pasta: r.pasta, exercicios: (r.exercicios ?? []) as Rotina['exercicios'] }))
  const plano = planoEfetivo((pref?.treino ?? {}) as PrefTreinoPlano, rotinas)
  const prox = proximosTreinos(hoje, plano, rotinas, (feitos ?? []).map(t => ({ dia: hojeSP(new Date(t.inicio)).data, titulo: t.titulo })))
  const dia = prox.find(p => p.data === hoje)
  const alvo = dia ?? prox[0]
  if (!alvo || !LETRAS.includes(alvo.letra)) return null
  const r = rotinas.find(x => x.id === plano.letras[alvo.letra])
  return { estado: dia ? (dia.feito ? 'feito' : 'hoje') : 'descanso', letra: alvo.letra, titulo: r?.titulo ?? `Treino ${alvo.letra}`, exercicios: r?.exercicios.length ?? 0,
    quando: dia ? null : `${DIAS_CURTOS[new Date(`${alvo.data}T12:00:00Z`).getUTCDay()]} ${alvo.data.slice(8)}/${alvo.data.slice(5, 7)}` }
}

async function agendaDe(db: SupabaseClient, u: string, hoje: string, minuto: number) {
  const [{ data: ligadas }, { data: tf }] = await Promise.all([
    db.from('agendas').select('google_id').eq('user_id', u).eq('ligada', true),
    db.from('tarefas').select('titulo, hora').eq('user_id', u).is('concluida_em', null).eq('data', hoje).not('hora', 'is', null),
  ])
  const { data: ev } = await db.from('eventos').select('titulo, inicio, minha_resposta').eq('user_id', u).in('agenda_id', (ligadas ?? []).map(a => a.google_id))
    .gte('inicio', `${hoje}T00:00:00${OFFSET}`).lt('inicio', `${hoje}T23:59:59${OFFSET}`).order('inicio')
  const itens = [
    ...(ev ?? []).filter(e => e.minha_resposta !== 'declined').map(e => ({ hora: hhmm(Date.parse(e.inicio)), titulo: e.titulo as string })),
    ...(tf ?? []).map(t => ({ hora: String(t.hora).slice(0, 5), titulo: `${t.titulo}` })),
  ].sort((a, b) => a.hora.localeCompare(b.hora))
  const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
  const prox = itens.findIndex(i => min(i.hora) >= minuto)
  return itens.slice(0, 8).map((i, k) => ({ ...i, passou: min(i.hora) < minuto, prox: k === prox }))
}

async function cardapioDe(db: SupabaseClient, u: string, hoje: string) {
  const { data } = await db.from('refeicoes').select('tipo, texto, nome_extra, receita_id').eq('user_id', u).eq('data', hoje).order('criado_em')
  const ids = [...new Set((data ?? []).map(r => r.receita_id).filter(Boolean))]
  const { data: rec } = ids.length ? await db.from('receitas').select('id, nome').in('id', ids) : { data: [] as { id: string; nome: string }[] }
  const nome = new Map((rec ?? []).map(r => [r.id, r.nome]))
  const ordem = ['cafe', 'lanche_manha', 'almoco', 'lanche', 'jantar', 'ceia', 'extra']
  return juntarPratos((data ?? []).sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo)))
    .map(l => ({ tipo: REFEICAO[l[0].tipo] ?? l[0].tipo, nome: l.map(r => (r.receita_id && nome.get(r.receita_id)) || r.texto || r.nome_extra || '—').join(', ') })).slice(0, 4)
}

async function lookDe(db: SupabaseClient, u: string, hoje: string) {
  const s = await sugestaoDoDia(db, u, hoje)
  const usado = s.usadoHoje ? s.usadoHoje.pecas.map(id => s.pecas.find(p => p.id === id)).filter(Boolean) as typeof s.pecas : null
  return { clima: s.clima ? { min: s.clima.min, max: s.clima.max, chuva: s.clima.chuva, hora: s.clima.chuvaHora } : null,
    pecas: (usado ?? s.sugestao.map(x => x.peca)).slice(0, 4).map(p => ({ nome: p.nome, cor: (p as { cor?: string | null }).cor ?? null })) }
}

async function comprasDe(db: SupabaseClient, u: string) {
  const { data } = await db.from('mercado').select('nome').eq('user_id', u).eq('feito', false).order('criado_em').limit(40)
  return { total: data?.length ?? 0, itens: (data ?? []).slice(0, 8).map(i => i.nome as string) }
}
