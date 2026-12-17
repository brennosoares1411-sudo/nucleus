// Aviso da manhã (7h30): um só, no lugar do look (7h), do resumo (8h) e da rajada das 9h (Finanças, Casa, aniversários, séries).
// Título: o dia e o clima. Corpo: uma linha por área, cada uma com o emoji dela; só entra a área ligada nos ajustes e com algo a dizer.
// Linhas com chave (alertas de Finanças, episódio) passam pela trava de avisos_enviados no cron: o mesmo alerta não volta amanhã.
import type { SupabaseClient } from '@supabase/supabase-js'
import { EMOJI } from './avisos'
import { OFFSET } from './agenda'
import { alertasDoDia } from './financas-alertas'
import { diasEntre, frescor } from './casa'
import { sugestaoDoDia } from './guarda-roupa-dados'
import { proximoAniversario } from './mundo'
import { avisosDeCultura } from './cultura-dados'
import { climaDeHoje } from './clima'

export type Linha = { texto: string; url: string; chave?: string }
export type AvisoManha = { titulo: string; linhas: Linha[] }

const fuso = 'America/Sao_Paulo'
/** 14h, 19h30 */
export const horaCurta = (ms: number) => {
  const [h, m] = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).split(':')
  return `${Number(h)}h${m === '00' ? '' : m}`
}
const diaDaSemana = (data: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long' }).format(Date.parse(`${data}T12:00:00Z`))
const mais = (lista: string[], n: number, sep = ' · ') => `${lista.slice(0, n).join(sep)}${lista.length > n ? ` +${lista.length - n}` : ''}`
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Cada bloco falha sozinho: um erro de Finanças não derruba o aviso. Os erros voltam para o log do cron. */
export async function montarAvisoManha(admin: SupabaseClient, userId: string, hoje: string, avisos: Record<string, boolean>, erros: Record<string, string>): Promise<AvisoManha> {
  const ligado = (k: string) => avisos[k] !== false
  const tentar = async <T,>(nome: string, f: () => Promise<T>): Promise<T | null> => { try { return await f() } catch (e) { erros[nome] = (e as Error).message; return null } }

  const [agenda, look, clima, fin, casa, aniv, series] = await Promise.all([
    ligado('resumo') ? tentar('agenda', () => agendaDoDia(admin, userId, hoje)) : null,
    ligado('look') ? tentar('look', () => sugestaoDoDia(admin, userId, hoje)) : null,
    climaDeHoje(),
    ligado('financas') ? tentar('financas', () => alertasDoDia(admin, userId, hoje)) : null,
    ligado('casa') ? tentar('casa', () => casaDoDia(admin, userId, hoje)) : null,
    ligado('aniversarios') ? tentar('aniversarios', () => aniversariosDoDia(admin, userId, hoje)) : null,
    tentar('cultura', () => avisosDeCultura(admin, userId, hoje, avisos)),
  ])

  const linhas: Linha[] = []
  if (agenda) linhas.push(...agenda)
  if (aniv?.length) linhas.push({ texto: `${EMOJI.aniversario} Aniversário: ${mais(aniv.map(p => p.idade ? `${p.nome} (${p.idade})` : p.nome), 3, ', ')}`, url: aniv.length === 1 ? `/pessoas?p=${aniv[0].id}` : '/pessoas' })
  for (const a of fin ?? []) linhas.push({ texto: `${EMOJI.financas} ${a.titulo}: ${a.corpo}`, url: a.url, chave: a.chave })
  if (casa) linhas.push(casa)
  if (look?.sugestao.length && !look.usadoHoje) {
    const camada = look.sugestao.find(x => x.vaga === 'camada')
    const pecas = look.sugestao.filter(x => ['cima', 'baixo', 'pes'].includes(x.vaga)).map(x => x.peca.nome.toLowerCase())
    linhas.push({ texto: `👕 ${pecas.join(' + ')}${camada ? `. Leve ${camada.peca.nome.toLowerCase()}` : ''}`, url: '/guarda-roupa' })
  }
  for (const s of series ?? []) linhas.push({ texto: `${EMOJI.serie} ${s.titulo}`, url: s.url, chave: s.chave })

  const dia = diaDaSemana(hoje)
  const c = clima ?? look?.clima ?? null
  const titulo = c
    ? `${c.chuva >= 50 ? EMOJI.chuva : EMOJI.manha} ${dia[0].toUpperCase()}${dia.slice(1)} · ${c.min}°–${c.max}°${c.chuva >= 50 ? `, chuva${c.chuvaHora ? ` às ${c.chuvaHora}` : ''}` : ''}`
    : `${EMOJI.manha} Bom dia · ${dia}`
  // Sem nada para dizer: só manda se o resumo da agenda está ligado (o "dia livre" também é notícia).
  if (!linhas.length && ligado('resumo')) linhas.push({ texto: `${EMOJI.agenda} Dia livre: nada marcado`, url: '/' })
  return { titulo, linhas }
}

async function agendaDoDia(admin: SupabaseClient, userId: string, hoje: string): Promise<Linha[]> {
  const [{ data: ligadas }, { data: tarefas }] = await Promise.all([
    admin.from('agendas').select('google_id').eq('user_id', userId).eq('ligada', true),
    admin.from('tarefas').select('id, data').eq('user_id', userId).is('concluida_em', null).lte('data', hoje),
  ])
  const { data: ev } = await admin.from('eventos').select('titulo, inicio, minha_resposta').eq('user_id', userId).in('agenda_id', (ligadas ?? []).map(a => a.google_id))
    .gte('inicio', `${hoje}T00:00:00${OFFSET}`).lt('inicio', `${hoje}T23:59:59${OFFSET}`).order('inicio')
  const eventos = (ev ?? []).filter(e => e.minha_resposta !== 'declined').map(e => `${horaCurta(Date.parse(e.inicio))} ${e.titulo}`)
  const deHoje = (tarefas ?? []).filter(t => t.data === hoje).length, atrasadas = (tarefas ?? []).length - deHoje
  const linhas: Linha[] = []
  if (eventos.length) linhas.push({ texto: `${EMOJI.agenda} ${mais(eventos, 3)}`, url: `/?d=${hoje}&v=dia` })
  if (deHoje || atrasadas) linhas.push({ texto: `${EMOJI.tarefa} ${[deHoje && plural(deHoje, 'tarefa hoje', 'tarefas hoje'), atrasadas && plural(atrasadas, 'atrasada', 'atrasadas')].filter(Boolean).join(' · ')}`, url: '/' })
  return linhas
}

async function aniversariosDoDia(admin: SupabaseClient, userId: string, hoje: string) {
  const { data } = await admin.from('pessoas').select('id, nome, aniversario').eq('user_id', userId).not('aniversario', 'is', null)
  return (data ?? []).map(p => ({ ...p, ...proximoAniversario(p.aniversario, hoje) })).filter(p => p.faltam === 0)
}

async function casaDoDia(admin: SupabaseClient, userId: string, hoje: string): Promise<Linha | null> {
  const amanha = new Date(Date.parse(`${hoje}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)
  const [{ data: rot }, { data: est }] = await Promise.all([
    admin.from('rotinas').select('nome, cada, ultima').eq('user_id', userId),
    admin.from('estoque').select('nome, validade').eq('user_id', userId).gt('quantidade', 0).not('validade', 'is', null).lte('validade', amanha),
  ])
  const atrasadas = (rot ?? []).filter(r => frescor(r.cada, r.ultima, hoje).estado === 'atrasada').map(r => r.nome.toLowerCase())
  const vence = (est ?? []).map(e => { const n = diasEntre(hoje, e.validade); return `${e.nome.toLowerCase()} ${n < 0 ? 'venceu' : n === 0 ? 'vence hoje' : 'vence amanhã'}` })
  const partes = [atrasadas.length && `atrasada: ${mais(atrasadas, 3, ', ')}`, vence.length && mais(vence, 2, ', ')].filter(Boolean)
  return partes.length ? { texto: `${EMOJI.casa} ${partes.join(' · ')}`, url: atrasadas.length ? '/casa' : '/compras?aba=estoque' } : null
}
