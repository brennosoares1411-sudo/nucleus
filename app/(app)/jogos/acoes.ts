'use server'
// Jogos. Dados do IGDB (busca, capa, arte, gêneros); o app só lê de lá. Estados como os filmes.
import { hojeSP } from '@/lib/linguagem'
import { buscarJogos, temIgdb } from '@/lib/igdb'
import { ONDE, type JogoIgdb } from '@/lib/jogos'
import { dataOuNull, ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const ESTADOS = ['quero', 'jogando', 'zerei', 'aband']
const nota = (n: unknown) => typeof n === 'number' && n >= 1 && n <= 5 ? Math.round(n) : null
const imagem = (v: unknown) => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : null

/** Busca com páginas (rolagem infinita). Sem tentar(): buscar não muda dados. */
export async function buscarNoIgdb(q: string, pagina = 1): Promise<{ erro?: string; achados?: JogoIgdb[]; mais?: boolean }> {
  try {
    await usuario()
    if (!temIgdb()) throw new Error('O IGDB ainda não está ligado no servidor (TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET). Cadastre à mão enquanto isso.')
    if (q.trim().length < 2) return { achados: [], mais: false }
    const achados = await buscarJogos(q.trim(), pagina)
    return { achados, mais: achados.length >= 20 && pagina < 10 }
  } catch (e) { return { erro: (e as Error).message } }
}

export type NovoJogo = { igdb_id: number | null; titulo: string; ano: number | null; capa: string | null; fundo: string | null; generos: string[]; estudio: string | null; resumo: string | null; estado: string; onde: string | null }
export async function adicionarJogo(j: NovoJogo) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const titulo = texto(j.titulo, 200)
    if (!titulo) throw new Error('Escreva o nome do jogo.')
    if (j.igdb_id) { const { data: ja } = await supabase.from('jogos').select('id').eq('igdb_id', j.igdb_id).maybeSingle(); if (ja) throw new Error('Esse jogo já está na lista.') }
    const estado = ESTADOS.includes(j.estado) ? j.estado : 'quero'
    return { id: ok<{ id: string }>(await supabase.from('jogos').insert({
      igdb_id: typeof j.igdb_id === 'number' ? j.igdb_id : null, titulo, ano: typeof j.ano === 'number' ? j.ano : null, capa: imagem(j.capa), fundo: imagem(j.fundo),
      generos: (j.generos ?? []).map(g => String(g).slice(0, 40)).slice(0, 4), estudio: texto(j.estudio, 120), resumo: texto(j.resumo, 1200),
      onde: ONDE.includes(j.onde ?? '') ? j.onde : null, estado, zerado_em: estado === 'zerei' ? hojeSP().data : null,
    }).select('id').single()).id }
  })
}

export type MudancaJogo = { estado?: string; nota?: number | null; horas?: number | null; onde?: string | null; comentario?: string; zerado_em?: string | null; indicou_id?: string | null; indicado_para?: string[] }
export async function alterarJogo(id: string, m: MudancaJogo) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha: Record<string, unknown> = {}
    if (m.estado !== undefined) { if (!ESTADOS.includes(m.estado)) throw new Error('Estado desconhecido.'); linha.estado = m.estado; if (m.estado === 'zerei' && m.zerado_em === undefined) linha.zerado_em = hojeSP().data }
    if (m.nota !== undefined) linha.nota = nota(m.nota)
    if (m.horas !== undefined) linha.horas = m.horas != null && m.horas >= 0 ? Math.min(99999, Math.round(m.horas * 10) / 10) : null
    if (m.onde !== undefined) linha.onde = m.onde && ONDE.includes(m.onde) ? m.onde : null
    if (m.comentario !== undefined) linha.comentario = texto(m.comentario, 2000)
    if (m.zerado_em !== undefined) linha.zerado_em = dataOuNull(m.zerado_em)
    if (m.indicou_id !== undefined) linha.indicou_id = uuidOuNull(m.indicou_id)
    if (m.indicado_para !== undefined) linha.indicado_para = m.indicado_para.filter(x => uuidOuNull(x))
    ok(await supabase.from('jogos').update(linha).eq('id', id))
  })
}
export async function apagarJogo(id: string) {
  return tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('jogos').delete().eq('id', id)) })
}
