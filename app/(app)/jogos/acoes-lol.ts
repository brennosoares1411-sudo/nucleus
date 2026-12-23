'use server'
// LoL: liga o Riot ID, atualiza o retrato e lê o que está guardado. Leitura e atualização não mexem no resto do app.
import { hojeSP } from '@/lib/linguagem'
import { anotarElo, lerRiotId, type DadosLol, type PontoElo } from '@/lib/lol'
import { retrato, temRiot } from '@/lib/riot'
import { usuario } from '@/lib/mundo-banco'

export type EstadoLol = { erro?: string; chave?: boolean; hoje?: string; conta?: { riotId: string; dados: DadosLol; historico: PontoElo[]; em: string } | null }
type LinhaLol = { riot_id: string; dados: DadosLol; historico: PontoElo[]; atualizado_em: string }
const SEM_TABELA = 'Falta rodar a migração 0058 no Supabase.'
const semTabela = (e: { code?: string }) => e.code === 'PGRST205' || e.code === '42P01'
const ver = (l: LinhaLol) => ({ riotId: l.riot_id, dados: l.dados, historico: l.historico, em: l.atualizado_em })

async function guardada() {
  const { supabase, userId } = await usuario()
  const { data, error } = await supabase.from('lol_conta').select('riot_id, dados, historico, atualizado_em').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(semTabela(error) ? SEM_TABELA : error.message)
  return { supabase, userId, linha: data as LinhaLol | null }
}

export async function lerLol(): Promise<EstadoLol> {
  try { const { linha } = await guardada(); return { chave: temRiot(), hoje: hojeSP().data, conta: linha && ver(linha) } } catch (e) { return { erro: (e as Error).message } }
}

/** Com um Riot ID, liga (ou troca) a conta; sem ele, atualiza a que já está ligada. */
export async function atualizarLol(riotId?: string): Promise<EstadoLol> {
  try {
    const { supabase, userId, linha } = await guardada()
    const id = lerRiotId(String(riotId ?? linha?.riot_id ?? ''))
    if (!id) throw new Error('Escreva o Riot ID inteiro, com a tag: Nome#BR1.')
    const mesma = linha?.riot_id.toLowerCase() === `${id.nome}#${id.tag}`.toLowerCase()
    // Dois toques seguidos não gastam o limite da Riot.
    if (mesma && Date.now() - Date.parse(linha!.atualizado_em) < 60_000 && !linha!.dados.parcial) return { chave: true, hoje: hojeSP().data, conta: ver(linha!) }
    const dados = await retrato(id, mesma ? linha!.dados : {}), hoje = hojeSP().data
    const nova: LinhaLol = { riot_id: `${dados.nome}#${dados.tag}`, dados, historico: anotarElo(mesma ? linha!.historico : [], hoje, dados.elos), atualizado_em: new Date().toISOString() }
    const { error } = await supabase.from('lol_conta').upsert({ user_id: userId, ...nova })
    if (error) throw new Error(error.message)
    return { chave: true, hoje, conta: ver(nova) }
  } catch (e) { return { erro: (e as Error).message } }
}

export async function desligarLol(): Promise<{ erro?: string }> {
  try { const { supabase, userId } = await usuario(); const { error } = await supabase.from('lol_conta').delete().eq('user_id', userId); return error ? { erro: error.message } : {} } catch (e) { return { erro: (e as Error).message } }
}
