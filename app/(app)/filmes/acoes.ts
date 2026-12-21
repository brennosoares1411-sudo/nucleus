'use server'
// Filmes e séries. Dados do TMDB (busca, pôster, elenco, onde assistir); o app só lê de lá.
import { hojeSP } from '@/lib/linguagem'
import { parTmdb } from '@/lib/cultura'
import { buscarTitulos, candidatosDeFilme, detalheDe, fundoDe, temTmdb, type Detalhe, type Resultado } from '@/lib/tmdb'
import { dataOuNull, ok, tentar, texto, trocarFotoDe, usuario, uuidOuNull } from '@/lib/mundo-banco'

const ESTADOS = ['quero', 'vendo', 'vi', 'aband']
const nota = (n: unknown) => typeof n === 'number' && n >= 1 && n <= 5 ? Math.round(n) : null

/** Busca com páginas (rolagem infinita). Sem tentar(): buscar não muda dados, então não revalida a tela a cada página. */
export async function buscarNoTmdb(q: string, pagina = 1): Promise<{ erro?: string; achados?: Resultado[]; mais?: boolean }> {
  try { await usuario(); return q.trim().length < 2 ? { achados: [], mais: false } : await buscarTitulos(q.trim().slice(0, 80), pagina) } catch (e) { return { erro: (e as Error).message } }
}
export async function detalhesDoTmdb(tipo: 'filme' | 'serie', id: number) {
  return tentar<{ d: Detalhe }>(async () => { await usuario(); return { d: await detalheDe(tipo, id) } })
}

export type NovoTitulo = { tmdb_id: number | null; tipo: 'filme' | 'serie'; titulo: string; ano: number | null; poster: string | null; fundo?: string | null; estado: string }
export async function adicionarTitulo(t: NovoTitulo) {
  return tentar<{ id: string }>(async () => {
    const { supabase } = await usuario()
    const titulo = texto(t.titulo, 200)
    if (!titulo) throw new Error('Escreva o título.')
    const estado = ESTADOS.includes(t.estado) ? t.estado : 'quero'
    const linha = { tmdb_id: t.tmdb_id, tipo: t.tipo === 'serie' ? 'serie' : 'filme', titulo, ano: t.ano, poster: t.poster, fundo: typeof t.fundo === 'string' && /^\/[\w.-]+$/.test(t.fundo) ? t.fundo : null, estado, visto_em: estado === 'vi' ? hojeSP().data : null, temporada: estado === 'vendo' && t.tipo === 'serie' ? 1 : null, episodio: estado === 'vendo' && t.tipo === 'serie' ? 0 : null }
    if (t.tmdb_id) {
      const { data: ja } = await supabase.from('titulos').select('id').eq('tmdb_id', t.tmdb_id).eq('tipo', linha.tipo).maybeSingle()
      if (ja) throw new Error('Já está na sua lista.')
    }
    return { id: ok<{ id: string }>(await supabase.from('titulos').insert(linha).select('id').single()).id }
  })
}

export type Mudanca = { estado?: string; nota?: number | null; comentario?: string; streaming?: string; temporada?: number | null; episodio?: number | null; visto_em?: string | null; indicou_id?: string | null; indicado_para?: string[]; com_quem?: string[] }
export async function alterarTitulo(id: string, m: Mudanca) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const linha: Record<string, unknown> = {}
    if (m.estado !== undefined) { if (!ESTADOS.includes(m.estado)) throw new Error('Estado desconhecido.'); linha.estado = m.estado; if (m.estado === 'vi' && m.visto_em === undefined) linha.visto_em = hojeSP().data }
    if (m.nota !== undefined) linha.nota = nota(m.nota)
    if (m.comentario !== undefined) linha.comentario = texto(m.comentario, 2000)
    if (m.streaming !== undefined) linha.streaming = texto(m.streaming, 40)
    if (m.temporada !== undefined) linha.temporada = m.temporada && m.temporada > 0 ? Math.round(m.temporada) : null
    if (m.episodio !== undefined) linha.episodio = m.episodio != null && m.episodio >= 0 ? Math.round(m.episodio) : null
    if (m.visto_em !== undefined) linha.visto_em = dataOuNull(m.visto_em)
    if (m.indicou_id !== undefined) linha.indicou_id = uuidOuNull(m.indicou_id)
    if (m.indicado_para !== undefined) linha.indicado_para = m.indicado_para.filter(x => uuidOuNull(x))
    if (m.com_quem !== undefined) linha.com_quem = m.com_quem.filter(x => uuidOuNull(x)).slice(0, 30)
    ok(await supabase.from('titulos').update(linha).eq('id', id))
  })
}
export async function apagarTitulo(id: string) {
  return tentar(async () => {
    const { supabase } = await usuario()
    const antiga = ok<{ foto: string | null }>(await supabase.from('titulos').select('foto').eq('id', id).single()).foto
    ok(await supabase.from('titulos').delete().eq('id', id))
    if (antiga) await supabase.storage.from('mundo').remove([antiga])
  })
}
export const fotoTitulo = async (id: string, dataUrl: string | null) => tentar(() => trocarFotoDe('titulos', id, dataUrl))

/** Letterboxd, passo 1: casa um lote de filmes (no máximo 15 por vez) com o TMDB. Sem certeza, devolve vazio para a pessoa revisar. */
export async function casarLetterboxd(lote: { nome: string; ano: number | null }[]) {
  return tentar<{ pares: (Resultado | null)[] }>(async () => {
    await usuario()
    if (!temTmdb()) throw new Error('Falta a chave do TMDB no servidor (TMDB_TOKEN).')
    const pares = await Promise.all(lote.slice(0, 15).map(async f => parTmdb(f.nome, f.ano, await candidatosDeFilme(f.nome, f.ano).catch(() => [])) as Resultado | null))
    return { pares }
  })
}
/** Letterboxd, passo 2: grava. Quem já está na lista não é alterado. */
export async function importarLetterboxd(itens: { tmdb_id: number; titulo: string; ano: number | null; poster: string | null; estado: 'vi' | 'quero'; nota: number | null; visto_em: string | null; comentario: string | null }[]) {
  return tentar<{ novos: number }>(async () => {
    const { supabase } = await usuario()
    const linhas = itens.slice(0, 200).map(i => ({ tmdb_id: i.tmdb_id, tipo: 'filme', titulo: i.titulo.slice(0, 200), ano: i.ano, poster: i.poster, estado: i.estado, nota: nota(i.nota), visto_em: dataOuNull(i.visto_em), comentario: texto(i.comentario, 2000), streaming: 'Letterboxd' }))
    const r = ok<{ id: string }[]>(await supabase.from('titulos').upsert(linhas, { onConflict: 'user_id,tmdb_id,tipo', ignoreDuplicates: true }).select('id'))
    return { novos: r.length }
  })
}

/** Busca no TMDB a imagem de fundo dos títulos que ainda não têm (até 20 por vez; os antigos e os do Letterboxd). */
export async function completarFundos() {
  return tentar<{ n: number }>(async () => {
    const { supabase } = await usuario()
    if (!temTmdb()) return { n: 0 }
    const faltam = ok<{ id: string; tipo: 'filme' | 'serie'; tmdb_id: number }[]>(await supabase.from('titulos').select('id, tipo, tmdb_id').is('fundo', null).not('tmdb_id', 'is', null).limit(20))
    let n = 0
    for (const t of faltam) {
      try { const f = await fundoDe(t.tipo, t.tmdb_id); ok(await supabase.from('titulos').update({ fundo: f ?? '' }).eq('id', t.id)); n++ } catch { break } // '' = o TMDB não tem
    }
    return { n }
  })
}
