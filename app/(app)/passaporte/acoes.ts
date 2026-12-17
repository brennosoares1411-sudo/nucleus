'use server'
// Passaporte cultural (M45): confere o que já está no app e carimba os países. Filmes e séries pelo TMDB, álbuns pelo MusicBrainz,
// restaurantes visitados e receitas pela cozinha. Cada pergunta aos sites fica no cache: a conferida seguinte só olha o que é novo.
import { tmdbGet, temTmdb } from '@/lib/tmdb'
import { artistaPrincipal, existe, paisDaCozinha, paisDoMusicBrainz, paisesDoTmdb, type Origem } from '@/lib/passaporte'
import { ok, tentar, texto, usuario, uuidOuNull } from '@/lib/mundo-banco'

const FALTA = 'Falta rodar a migração 0030 no Supabase.'
const traduzir = (m: string) => /passaporte|does not exist|schema cache/.test(m) ? FALTA : m
type Novo = { pais: string; origem: Origem; ref_id: string | null; titulo: string; auto: boolean }
const esperar = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Uma rodada de conferência. Devolve quantos carimbos novos e se ainda falta olhar alguma coisa (aí a tela chama de novo). */
export async function conferir() {
  return tentar<{ novos: number; faltam: number }>(async () => {
    const { supabase } = await usuario()
    const [cache, titulos, albuns, visitas, lugares, receitas] = await Promise.all([
      supabase.from('passaporte_cache').select('chave, paises'),
      supabase.from('titulos').select('id, tmdb_id, tipo, titulo').in('estado', ['vi', 'vendo']).not('tmdb_id', 'is', null),
      supabase.from('albuns').select('id, titulo, artista').in('estado', ['ouvi', 'ouvindo']),
      supabase.from('visitas').select('lugar_id'),
      supabase.from('lugares').select('*'), // '*': cozinha vem com a migração 0025
      supabase.from('receitas').select('id, nome, etiquetas, colecao').eq('rascunho', false),
    ])
    if (cache.error) throw new Error(traduzir(cache.error.message))
    const sabe = new Map((cache.data ?? []).map(c => [c.chave as string, c.paises as string[]]))
    const novos: Novo[] = [], guardar: { chave: string; paises: string[] }[] = []
    let faltam = 0

    // Filmes e séries vistos: país de origem no TMDB (de 6 em 6, até 36 por rodada).
    if (temTmdb()) {
      const pend = (titulos.data ?? []).filter(t => !sabe.has(`tmdb:${t.tipo}:${t.tmdb_id}`))
      const agora = pend.slice(0, 36); faltam += pend.length - agora.length
      for (let i = 0; i < agora.length; i += 6) await Promise.all(agora.slice(i, i + 6).map(async t => {
        try { const j = await tmdbGet<Parameters<typeof paisesDoTmdb>[0]>(`/${t.tipo === 'serie' ? 'tv' : 'movie'}/${t.tmdb_id}`); const p = paisesDoTmdb(j); guardar.push({ chave: `tmdb:${t.tipo}:${t.tmdb_id}`, paises: p }); sabe.set(`tmdb:${t.tipo}:${t.tmdb_id}`, p) } catch { faltam++ }
      }))
      for (const t of titulos.data ?? []) for (const pais of sabe.get(`tmdb:${t.tipo}:${t.tmdb_id}`) ?? []) novos.push({ pais, origem: t.tipo === 'serie' ? 'serie' : 'filme', ref_id: t.id, titulo: t.titulo, auto: true })
    }

    // Álbuns ouvidos: país do artista no MusicBrainz (pede uma pergunta por segundo; até 10 por rodada).
    const artistas = [...new Set((albuns.data ?? []).map(a => artistaPrincipal(a.artista ?? '')).filter(a => a.length > 1))]
    const pendA = artistas.filter(a => !sabe.has(`mb:${a.toLowerCase()}`))
    const agoraA = pendA.slice(0, 10); faltam += pendA.length - agoraA.length
    for (const [i, a] of agoraA.entries()) {
      if (i) await esperar(1100)
      try {
        const r = await fetch(`https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent(`artist:"${a.replace(/"/g, '')}"`)}&limit=3&fmt=json`, { headers: { 'User-Agent': 'Nucleus/1.0 (app pessoal de cultura)', Accept: 'application/json' }, signal: AbortSignal.timeout(8000), cache: 'no-store' })
        if (r.status === 503) { faltam++; continue }
        const p = r.ok ? paisDoMusicBrainz(await r.json()) : null
        const lista = p ? [p] : []
        guardar.push({ chave: `mb:${a.toLowerCase()}`, paises: lista }); sabe.set(`mb:${a.toLowerCase()}`, lista)
      } catch { faltam++ }
    }
    for (const al of albuns.data ?? []) for (const pais of sabe.get(`mb:${artistaPrincipal(al.artista ?? '').toLowerCase()}`) ?? []) novos.push({ pais, origem: 'album', ref_id: al.id, titulo: `${al.titulo}${al.artista ? ` · ${al.artista}` : ''}`, auto: true })

    // Restaurantes em que você esteve (com visita) e receitas: pela cozinha escrita no nome, tipo ou etiquetas.
    const visitados = new Set((visitas.data ?? []).map(v => v.lugar_id as string))
    for (const l of (lugares.data ?? []) as { id: string; nome: string; tipo: string; cozinha?: string | null }[]) {
      if (!visitados.has(l.id)) continue
      const pais = paisDaCozinha(`${l.cozinha ?? ''} ${l.tipo} ${l.nome}`)
      if (pais) novos.push({ pais, origem: 'lugar', ref_id: l.id, titulo: l.nome, auto: true })
    }
    for (const r of receitas.data ?? []) {
      const pais = paisDaCozinha(`${r.nome} ${(r.etiquetas ?? []).join(' ')} ${r.colecao ?? ''}`)
      if (pais) novos.push({ pais, origem: 'receita', ref_id: r.id, titulo: r.nome, auto: true })
    }

    if (guardar.length) await supabase.from('passaporte_cache').upsert(guardar.map(g => ({ ...g, lido_em: new Date().toISOString() })), { onConflict: 'user_id,chave' })
    const validos = novos.filter(n => existe(n.pais))
    const antes = (await supabase.from('passaporte_carimbos').select('id', { count: 'exact', head: true })).count ?? 0
    for (let i = 0; i < validos.length; i += 300) ok(await supabase.from('passaporte_carimbos').upsert(validos.slice(i, i + 300), { onConflict: 'user_id,origem,ref_id,pais', ignoreDuplicates: true }))
    const depois = (await supabase.from('passaporte_carimbos').select('id', { count: 'exact', head: true })).count ?? 0
    return { novos: depois - antes, faltam }
  })
}

/** Carimbo à mão (um livro lido, um show, um prato que comeu fora). */
export async function carimbar(c: { pais: string; origem: Origem; ref_id: string | null; titulo: string }) {
  return tentar(async () => {
    const { supabase } = await usuario()
    if (!existe(c.pais)) throw new Error('Escolha o país.')
    const titulo = texto(c.titulo, 200)
    if (!titulo) throw new Error('Diga o que carimba (o título).')
    const r = await supabase.from('passaporte_carimbos').upsert({ pais: c.pais, origem: c.origem, ref_id: uuidOuNull(c.ref_id), titulo, auto: false, ignorado: false }, { onConflict: 'user_id,origem,ref_id,pais' })
    if (r.error) throw new Error(traduzir(r.error.message))
  })
}
/** Tira um carimbo. Os automáticos ficam marcados como ignorados (para não voltarem); os à mão são apagados. */
export async function descarimbar(id: string, auto: boolean) {
  return tentar(async () => { const { supabase } = await usuario(); ok(auto ? await supabase.from('passaporte_carimbos').update({ ignorado: true }).eq('id', id) : await supabase.from('passaporte_carimbos').delete().eq('id', id)) })
}
export const devolver = async (id: string) => tentar(async () => { const { supabase } = await usuario(); ok(await supabase.from('passaporte_carimbos').update({ ignorado: false }).eq('id', id)) })

export type Sugestao = { tmdb_id: number; tipo: 'filme' | 'serie'; titulo: string; ano: number | null; poster: string | null; nota: number }
/** Filmes e séries bem avaliados de um país (TMDB "descobrir"). */
export async function sugestoesDe(pais: string): Promise<{ erro?: string; filmes?: Sugestao[] }> {
  try {
    await usuario()
    if (!existe(pais)) return { filmes: [] }
    if (!temTmdb()) return { erro: 'Sem a chave do TMDB no servidor, não há sugestões de filmes.' }
    type R = { results: { id: number; title?: string; name?: string; release_date?: string; first_air_date?: string; poster_path: string | null; vote_average: number }[] }
    const base = { with_origin_country: pais, sort_by: 'vote_average.desc', 'vote_count.gte': '300' }
    const [f, s] = await Promise.all([tmdbGet<R>('/discover/movie', base), tmdbGet<R>('/discover/tv', { ...base, 'vote_count.gte': '150' })])
    const lista = [...f.results.slice(0, 6).map(r => ({ r, tipo: 'filme' as const })), ...s.results.slice(0, 3).map(r => ({ r, tipo: 'serie' as const }))]
    return { filmes: lista.map(({ r, tipo }) => ({ tmdb_id: r.id, tipo, titulo: (r.title ?? r.name) || '', ano: Number((r.release_date ?? r.first_air_date ?? '').slice(0, 4)) || null, poster: r.poster_path, nota: Math.round(r.vote_average * 10) / 10 })) }
  } catch (e) { return { erro: (e as Error).message } }
}
