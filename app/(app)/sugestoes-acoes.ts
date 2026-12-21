'use server'
// Sugestões dentro das salas (fase 12): fontes reais, sem IA, em fileiras com páginas (rolagem sem fim).
// Filmes/séries: TMDB (recomendações do que você amou, em alta, bem avaliados, estreias). Jogos: IGDB. Livros: Open Library.
// Música: Spotify (lançamentos, mais dos seus artistas, por gênero). O pedido em texto livre passa pela IA, que vê só títulos e notas.
import { tmdbGet, IMG } from '@/lib/tmdb'
import { igdbPost, temIgdb } from '@/lib/igdb'
import { imgIgdb, lerJogos } from '@/lib/jogos'
import { spotifyApp, temSpotify } from '@/lib/spotify'
import { itemSp, type ItemSp } from '@/lib/spotify-itens'
import { buscarLivros } from '@/lib/livros-api'
import { normal } from '@/lib/cultura'
import { geminiJSON } from '@/lib/gemini'
import { ok, texto, usuario, type Resultado } from '@/lib/mundo-banco'
import { sugerirJogos, sugerirLivros, sugerirTitulos } from './cultura-ia-acoes'
import { adicionarTitulo } from './filmes/acoes'
import { adicionarJogo } from './jogos/acoes'
import { adicionarLivro } from './livros/acoes'
import { adicionarAlbum } from './musica/acoes'

export type TipoSug = 'filme' | 'musica' | 'jogo' | 'livro'
export type ItemSug = {
  chave: string; titulo: string; sub: string; img: string | null; nota: number | null; extra: string | null; porque: string | null; link: string | null
  sinopse: string | null; ano: number | null
  // o que é preciso para guardar na coleção
  salvar: { tmdb_id?: number; midia?: 'filme' | 'serie'; poster?: string | null; fundo?: string | null; igdb_id?: number; capa?: string | null; generos?: string[]; estudio?: string | null
    isbn?: string | null; autor?: string; paginas?: number | null; spotify_id?: string; artista?: string }
}
export type PaginaSug = { itens: ItemSug[]; mais: boolean; motivo: string }

const sementeDe = (pagina: number, n: number) => n ? pagina % n : 0

// ---------- Filmes e séries (TMDB) ----------
type BrutoTmdb = { id: number; media_type?: string; title?: string; name?: string; release_date?: string; first_air_date?: string; poster_path?: string | null; backdrop_path?: string | null; vote_average?: number; overview?: string; genre_ids?: number[] }
const GEN_FILME: Record<string, [number, number]> = { acao: [28, 10759], comedia: [35, 35], drama: [18, 18], terror: [27, 9648], ficcao: [878, 10765], animacao: [16, 16], suspense: [53, 80], romance: [10749, 10766] }
function deTmdb(r: BrutoTmdb, midia: 'filme' | 'serie', porque: string | null): ItemSug {
  const ano = Number((r.release_date ?? r.first_air_date ?? '').slice(0, 4)) || null
  return { chave: `${midia}-${r.id}`, titulo: (r.title ?? r.name) || '', sub: [ano, midia === 'serie' ? 'Série' : 'Filme'].filter(Boolean).join(' · '), img: IMG(r.poster_path ?? null), nota: r.vote_average ? Math.round(r.vote_average * 10) / 10 : null,
    extra: null, porque, link: `https://www.themoviedb.org/${midia === 'serie' ? 'tv' : 'movie'}/${r.id}`, sinopse: r.overview || null, ano,
    salvar: { tmdb_id: r.id, midia, poster: r.poster_path ?? null, fundo: r.backdrop_path ?? null } }
}
async function filmes(fileira: string, pagina: number, filtro: string, genero: string): Promise<PaginaSug> {
  const { supabase } = await usuario()
  const meus = ok<{ tmdb_id: number | null; tipo: string; titulo: string; estado: string; nota: number | null }[]>(await supabase.from('titulos').select('tmdb_id, tipo, titulo, estado, nota').limit(2000)) ?? []
  const tem = new Set(meus.filter(t => t.tmdb_id).map(t => `${t.tipo}-${t.tmdb_id}`))
  const midias: ('filme' | 'serie')[] = filtro === 'filme' ? ['filme'] : filtro === 'serie' ? ['serie'] : ['filme', 'serie']
  const g = GEN_FILME[genero]
  const ok_ = (r: BrutoTmdb, m: 'filme' | 'serie') => !tem.has(`${m}-${r.id}`) && r.poster_path && (!g || (r.genre_ids ?? []).includes(m === 'filme' ? g[0] : g[1]))
  const p = String(pagina + 1)
  let itens: ItemSug[] = [], mais = true, motivo = ''
  if (fileira === 'pra-voce') {
    const amados = meus.filter(t => t.tmdb_id && t.estado === 'vi' && (t.nota ?? 0) >= 4 && midias.includes(t.tipo as 'filme')).sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)).slice(0, 12)
    const base = amados.length ? amados : meus.filter(t => t.tmdb_id && midias.includes(t.tipo as 'filme')).slice(0, 12)
    if (!base.length) return filmes('alta', pagina, filtro, genero)
    const s = base[sementeDe(pagina, base.length)], m = s.tipo as 'filme' | 'serie'
    const j = await tmdbGet<{ results: BrutoTmdb[] }>(`/${m === 'serie' ? 'tv' : 'movie'}/${s.tmdb_id}/recommendations`, { page: String(Math.floor(pagina / base.length) + 1) })
    motivo = `Porque você ${s.nota ? `deu ${s.nota}★ a` : 'gostou de'} ${s.titulo}`
    itens = j.results.filter(r => ok_(r, m)).map(r => deTmdb(r, m, `Parecido com ${s.titulo}`))
    mais = pagina < base.length * 3
  } else if (fileira === 'alta') {
    const j = await tmdbGet<{ results: BrutoTmdb[]; total_pages: number }>(filtro === 'todos' ? '/trending/all/week' : `/trending/${filtro === 'serie' ? 'tv' : 'movie'}/week`, { page: p })
    itens = j.results.filter(r => r.media_type !== 'person').map(r => [r, r.media_type === 'tv' || filtro === 'serie' ? 'serie' : 'filme'] as const).filter(([r, m]) => ok_(r, m)).map(([r, m]) => deTmdb(r, m, 'Em alta esta semana'))
    motivo = 'O que mais gente está vendo esta semana'; mais = pagina + 1 < Math.min(j.total_pages, 20)
  } else if (fileira === 'bem') {
    const rs = await Promise.all(midias.map(async m => {
      const j = await tmdbGet<{ results: BrutoTmdb[]; total_pages: number }>(`/discover/${m === 'serie' ? 'tv' : 'movie'}`, { page: p, sort_by: 'vote_average.desc', 'vote_count.gte': m === 'serie' ? '800' : '2500', ...(g ? { with_genres: String(m === 'filme' ? g[0] : g[1]) } : {}) })
      return j.results.filter(r => ok_(r, m)).map(r => deTmdb(r, m, `Nota ${r.vote_average?.toFixed(1)} no TMDB`))
    }))
    itens = rs.flat().sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)); motivo = 'Os mais bem avaliados que você ainda não viu'; mais = pagina < 20
  } else {
    const rs = await Promise.all(midias.map(async m => {
      const j = await tmdbGet<{ results: BrutoTmdb[] }>(m === 'serie' ? '/tv/on_the_air' : '/movie/now_playing', { page: p, region: 'BR' })
      return j.results.filter(r => ok_(r, m)).map(r => deTmdb(r, m, m === 'serie' ? 'Com episódio novo' : 'Nos cinemas agora'))
    }))
    itens = rs.flat(); motivo = 'Estreias e séries no ar'; mais = pagina < 8
  }
  return { itens, mais, motivo }
}

// ---------- Jogos (IGDB) ----------
const CAMPOS = 'fields name,first_release_date,cover.image_id,artworks.image_id,screenshots.image_id,genres.name,platforms.abbreviation,summary,involved_companies.company.name,involved_companies.developer,aggregated_rating,total_rating,url;'
const GEN_JOGO: Record<string, number> = { rpg: 12, aventura: 31, tiro: 5, estrategia: 15, indie: 32, plataforma: 8, luta: 4, corrida: 10 }
async function jogos(fileira: string, pagina: number, filtro: string, genero: string): Promise<PaginaSug> {
  if (!temIgdb()) throw new Error('O IGDB ainda não está ligado no servidor (TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET).')
  const { supabase } = await usuario()
  const meus = ok<{ igdb_id: number | null; titulo: string; estado: string; nota: number | null }[]>(await supabase.from('jogos').select('igdb_id, titulo, estado, nota').limit(2000)) ?? []
  const tem = new Set(meus.map(j => j.igdb_id).filter(Boolean))
  const agora = Math.floor(Date.now() / 1000), N = 24, off = pagina * N
  const onde = [filtro === 'pc' ? 'platforms = (6)' : null, GEN_JOGO[genero] ? `genres = (${GEN_JOGO[genero]})` : null, 'version_parent = null', 'cover != null'].filter(Boolean).join(' & ')
  let corpo = '', motivo = '', porque = ''
  if (fileira === 'pra-voce') {
    const amados = meus.filter(j => j.igdb_id && ((j.nota ?? 0) >= 4 || j.estado === 'zerei' || j.estado === 'jogando')).slice(0, 20)
    if (!amados.length) return jogos('bem', pagina, filtro, genero)
    const s = amados[sementeDe(pagina, amados.length)]
    const sim = await igdbPost('games', `fields similar_games; where id = ${s.igdb_id};`) as { similar_games?: number[] }[]
    const ids = (sim[0]?.similar_games ?? []).filter(i => !tem.has(i))
    if (!ids.length) return { itens: [], mais: pagina + 1 < amados.length, motivo: '' }
    corpo = `${CAMPOS} where id = (${ids.join(',')}) & ${onde}; limit 20;`
    motivo = `Porque você ${s.estado === 'zerei' ? 'zerou' : s.nota ? `deu ${s.nota}★ a` : 'jogou'} ${s.titulo}`; porque = `Parecido com ${s.titulo}`
    const bruto = await igdbPost('games', corpo)
    return { itens: deIgdb(bruto, tem, porque), mais: pagina + 1 < amados.length * 2, motivo }
  }
  if (fileira === 'alta') { corpo = `${CAMPOS} where ${onde} & first_release_date > ${agora - 365 * 86400} & total_rating_count > 15; sort total_rating_count desc; limit ${N}; offset ${off};`; motivo = 'Os mais jogados e comentados do último ano'; porque = 'Em alta' }
  else if (fileira === 'bem') { corpo = `${CAMPOS} where ${onde} & aggregated_rating_count > 8 & aggregated_rating > 80; sort aggregated_rating desc; limit ${N}; offset ${off};`; motivo = 'Nota alta da crítica'; porque = 'Aclamado pela crítica' }
  else { corpo = `${CAMPOS} where ${onde} & first_release_date > ${agora - 90 * 86400} & first_release_date < ${agora} & hypes > 3; sort first_release_date desc; limit ${N}; offset ${off};`; motivo = 'Lançados nos últimos 3 meses'; porque = 'Lançamento' }
  const bruto = await igdbPost('games', corpo)
  const itens = deIgdb(bruto, tem, porque)
  return { itens, mais: Array.isArray(bruto) && bruto.length === N && pagina < 15, motivo }
}
function deIgdb(bruto: unknown, tem: Set<number | null>, porque: string): ItemSug[] {
  const notas = new Map((Array.isArray(bruto) ? bruto as { id: number; aggregated_rating?: number; total_rating?: number; url?: string }[] : []).map(b => [b.id, b]))
  return lerJogos(bruto).filter(j => !tem.has(j.igdb_id)).map(j => {
    const b = notas.get(j.igdb_id), n = b?.aggregated_rating ?? b?.total_rating ?? null
    return { chave: `jogo-${j.igdb_id}`, titulo: j.titulo, sub: [j.ano, j.generos[0]].filter(Boolean).join(' · '), img: imgIgdb(j.capa), nota: n ? Math.round(n) : null,
      extra: j.plataformas.includes('PC') ? 'PC' : j.plataformas[0] ?? null, porque, link: b?.url ?? null, sinopse: j.resumo, ano: j.ano,
      salvar: { igdb_id: j.igdb_id, capa: j.capa, fundo: j.fundo, generos: j.generos, estudio: j.estudio } }
  })
}

// ---------- Livros (Open Library) ----------
type DocOL = { key?: string; title?: string; author_name?: string[]; first_publish_year?: number; cover_i?: number; isbn?: string[]; number_of_pages_median?: number; ratings_average?: number; subject?: string[] }
const GEN_LIVRO: Record<string, string> = { fantasia: 'fantasy', romance: 'romance', misterio: 'mystery', ficcao: 'science_fiction', historia: 'history', biografia: 'biography', classico: 'classics', brasil: 'brazilian_literature' }
async function ol<T>(url: string): Promise<T | null> { try { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(9000) }); return r.ok ? await r.json() as T : null } catch { return null } }
function deOL(d: DocOL, porque: string): ItemSug | null {
  if (!d.title || !d.cover_i) return null
  const isbn = d.isbn?.find(i => i.length === 13) ?? d.isbn?.[0] ?? null, autor = (d.author_name ?? []).slice(0, 2).join(', ')
  return { chave: `livro-${d.key ?? d.title}`, titulo: d.title, sub: [autor, d.first_publish_year].filter(Boolean).join(' · '), img: `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`,
    nota: d.ratings_average ? Math.round(d.ratings_average * 10) / 10 : null, extra: null, porque, link: d.key ? `https://openlibrary.org${d.key}` : null, sinopse: null, ano: d.first_publish_year ?? null,
    salvar: { isbn, autor, capa: `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg`, paginas: d.number_of_pages_median ?? null } }
}
const CAMPOS_OL = 'key,title,author_name,first_publish_year,cover_i,isbn,number_of_pages_median,ratings_average'
async function livros(fileira: string, pagina: number, _filtro: string, genero: string): Promise<PaginaSug> {
  const { supabase } = await usuario()
  const meus = ok<{ titulo: string; autor: string; estado: string; nota: number | null }[]>(await supabase.from('livros').select('titulo, autor, estado, nota').limit(2000)) ?? []
  const tem = new Set(meus.map(l => normal(l.titulo)))
  const fora = (x: ItemSug | null): x is ItemSug => Boolean(x) && !tem.has(normal(x!.titulo))
  const N = 24, p = String(pagina + 1), sub = GEN_LIVRO[genero]
  if (fileira === 'pra-voce') {
    const autores = [...new Set(meus.filter(l => l.autor && ((l.nota ?? 0) >= 4 || l.estado === 'lido' || l.estado === 'lendo')).map(l => l.autor.split(',')[0].trim()))].slice(0, 15)
    if (!autores.length) return livros('bem', pagina, _filtro, genero)
    const a = autores[sementeDe(pagina, autores.length)]
    const j = await ol<{ docs?: DocOL[] }>(`https://openlibrary.org/search.json?author=${encodeURIComponent(a)}&sort=rating&limit=${N}&fields=${CAMPOS_OL}`)
    return { itens: (j?.docs ?? []).map(d => deOL(d, `Mais de ${a}`)).filter(fora), mais: pagina + 1 < autores.length, motivo: `Mais de ${a}, que você leu` }
  }
  if (fileira === 'alta') {
    const j = await ol<{ works?: DocOL[] }>(`https://openlibrary.org/trending/weekly.json?limit=${N}&page=${p}`)
    return { itens: (j?.works ?? []).map(d => deOL(d, 'Em alta esta semana')).filter(fora), mais: (j?.works?.length ?? 0) >= N && pagina < 10, motivo: 'Os mais procurados da semana na Open Library' }
  }
  if (fileira === 'br') {
    const j = await ol<{ docs?: DocOL[] }>(`https://openlibrary.org/search.json?q=language:por${sub ? `+subject:${sub}` : ''}&sort=rating&limit=${N}&page=${p}&fields=${CAMPOS_OL}`)
    return { itens: (j?.docs ?? []).map(d => deOL(d, 'Em português')).filter(fora), mais: (j?.docs?.length ?? 0) >= N && pagina < 15, motivo: 'Bem avaliados com edição em português' }
  }
  const j = await ol<{ docs?: DocOL[] }>(`https://openlibrary.org/search.json?q=subject:${sub ?? 'fiction'}&sort=rating&limit=${N}&page=${p}&fields=${CAMPOS_OL}`)
  return { itens: (j?.docs ?? []).map(d => deOL(d, 'Muito bem avaliado')).filter(fora), mais: (j?.docs?.length ?? 0) >= N && pagina < 15, motivo: 'Os mais bem avaliados pelos leitores' }
}

// ---------- Música (Spotify) ----------
const GEN_MUSICA = ['mpb', 'rock', 'pop', 'jazz', 'hip-hop', 'indie', 'samba', 'eletronica']
function deSp(a: ItemSp, porque: string): ItemSug {
  return { chave: `sp-${a.id}`, titulo: a.nome, sub: [a.artista ?? a.sub, a.ano].filter(Boolean).join(' · '), img: a.capa, nota: null, extra: null, porque, link: a.link, sinopse: null, ano: a.ano ?? null,
    salvar: { spotify_id: a.id, artista: a.artista ?? a.sub, capa: a.capa } }
}
async function musica(fileira: string, pagina: number, _filtro: string, genero: string): Promise<PaginaSug> {
  if (!temSpotify()) throw new Error('O Spotify ainda não está ligado no servidor.')
  const { supabase } = await usuario()
  const meus = ok<{ spotify_id: string | null; titulo: string; artista: string; nota: number | null }[]>(await supabase.from('albuns').select('spotify_id, titulo, artista, nota').limit(2000)) ?? []
  const tem = new Set(meus.map(a => a.spotify_id).filter(Boolean)), nomes = new Set(meus.map(a => normal(`${a.artista} ${a.titulo}`)))
  const fora = (a: ItemSp) => a.tipo === 'album' && !tem.has(a.id) && !nomes.has(normal(`${a.artista} ${a.nome}`))
  const off = String(pagina * 10)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Lista = { albums?: { items: any[]; next: string | null } }
  if (fileira === 'pra-voce') {
    const artistas = [...new Set(meus.sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)).map(a => a.artista.split(',')[0].trim()).filter(Boolean))].slice(0, 20)
    if (!artistas.length) return musica('novos', pagina, _filtro, genero)
    const a = artistas[sementeDe(pagina, artistas.length)]
    const j = await spotifyApp<Lista>('/search', { q: `artist:"${a}"`, type: 'album', limit: '10', market: 'BR' })
    return { itens: (j.albums?.items ?? []).map(itemSp).filter((x): x is ItemSp => Boolean(x)).filter(fora).map(x => deSp(x, `Mais de ${a}`)), mais: pagina + 1 < artistas.length, motivo: `Outros discos de ${a}` }
  }
  if (fileira === 'genero') {
    const gn = GEN_MUSICA.includes(genero) ? genero : 'mpb'
    const j = await spotifyApp<{ tracks?: { items: { album?: unknown }[]; next: string | null } }>('/search', { q: `genre:"${gn === 'eletronica' ? 'electronic' : gn}"`, type: 'track', limit: '10', offset: off, market: 'BR' })
    const vistos = new Set<string>()
    const itens = (j.tracks?.items ?? []).map(t => itemSp(t.album)).filter((x): x is ItemSp => Boolean(x)).filter(x => fora(x) && !vistos.has(x.id) && Boolean(vistos.add(x.id))).map(x => deSp(x, `Gênero: ${gn}`))
    return { itens, mais: Boolean(j.tracks?.next) && pagina < 30, motivo: `Discos de ${gn}` }
  }
  const j = await spotifyApp<Lista>('/browse/new-releases', { limit: '20', offset: String(pagina * 20) })
  return { itens: (j.albums?.items ?? []).map(itemSp).filter((x): x is ItemSp => Boolean(x)).filter(fora).map(x => deSp(x, 'Lançamento')), mais: Boolean(j.albums?.next) && pagina < 10, motivo: 'Lançamentos da semana' }
}

/** Uma página de uma fileira. */
export async function sugestoes(tipo: TipoSug, fileira: string, pagina: number, filtro = 'todos', genero = ''): Promise<Resultado<PaginaSug>> {
  try {
    const f = { filme: filmes, jogo: jogos, livro: livros, musica }[tipo]
    if (!f) throw new Error('Tipo desconhecido.')
    return await f(String(fileira).slice(0, 20), Math.max(0, Math.min(60, Math.floor(Number(pagina) || 0))), String(filtro).slice(0, 20), String(genero).slice(0, 20))
  } catch (e) { return { erro: (e as Error).message } }
}

/** Pedido em texto livre: a IA (que vê só títulos e notas) dá nomes; cada nome vira um item real da fonte. */
export async function pedirSugestoes(tipo: TipoSug, pedido: string): Promise<Resultado<PaginaSug>> {
  try {
    const p = texto(pedido, 200) ?? ''
    const r = tipo === 'filme' ? await sugerirTitulos(p) : tipo === 'livro' ? await sugerirLivros(p) : tipo === 'jogo' ? await sugerirJogos(p) : await sugerirDiscos(p)
    if (r.erro) throw new Error(r.erro)
    const nomes = (r.itens ?? []).slice(0, 8)
    const achados = await Promise.all(nomes.map(async n => {
      try {
        if (tipo === 'filme') {
          const j = await tmdbGet<{ results: BrutoTmdb[] }>('/search/multi', { query: n.titulo, include_adult: 'false' })
          const x = j.results.find(r => r.media_type === 'movie' || r.media_type === 'tv')
          return x ? deTmdb(x, x.media_type === 'tv' ? 'serie' : 'filme', n.motivo) : null
        }
        if (tipo === 'jogo') {
          const b = await igdbPost('games', `search "${n.titulo.replace(/["\\]/g, ' ').slice(0, 80)}"; ${CAMPOS} where version_parent = null; limit 1;`)
          return deIgdb(b, new Set(), n.motivo)[0] ?? null
        }
        if (tipo === 'livro') {
          const l = (await buscarLivros(n.titulo))[0]
          return l ? { chave: `livro-${l.isbn ?? l.titulo}`, titulo: l.titulo, sub: l.autor, img: l.capa, nota: null, extra: null, porque: n.motivo, link: null, sinopse: null, ano: null, salvar: { isbn: l.isbn, autor: l.autor, capa: l.capa, paginas: l.paginas } } satisfies ItemSug : null
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const j = await spotifyApp<{ albums?: { items: any[] } }>('/search', { q: n.titulo, type: 'album', limit: '1', market: 'BR' })
        const a = itemSp(j.albums?.items?.[0]); return a ? deSp(a, n.motivo) : null
      } catch { return null }
    }))
    return { itens: achados.filter((x): x is ItemSug => Boolean(x)), mais: false, motivo: `Pelo seu pedido: “${p || 'surpreenda-me'}”` }
  } catch (e) { return { erro: (e as Error).message } }
}

async function sugerirDiscos(pedido: string): Promise<Resultado<{ itens: { titulo: string; sub: string; motivo: string }[] }>> {
  try {
    const { supabase } = await usuario()
    const a = ok<{ titulo: string; artista: string; nota: number | null }[]>(await supabase.from('albuns').select('titulo, artista, nota').limit(300)) ?? []
    const gosto = a.sort((x, y) => (y.nota ?? 0) - (x.nota ?? 0)).slice(0, 25).map(x => `${x.artista} - ${x.titulo}${x.nota ? ` (${x.nota}/5)` : ''}`).join('; ') || 'nada ainda'
    const r = await geminiJSON<{ itens?: { titulo?: string; sub?: string; motivo?: string }[] }>([{ text: `Sugira 6 álbuns para ouvir. Pedido: "${pedido || 'surpreenda-me'}". Discos que já tenho (com nota): ${gosto}. Não repita os que já tenho. Responda em português do Brasil, só JSON {"itens":[{"titulo":"artista - álbum","sub":"ano","motivo":"uma frase ligando ao gosto"}]}.` }], 25000)
    return { itens: (r.itens ?? []).map(i => ({ titulo: texto(i.titulo, 120) ?? '', sub: texto(i.sub, 40) ?? '', motivo: texto(i.motivo, 220) ?? '' })).filter(i => i.titulo).slice(0, 6) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** Guarda a sugestão na coleção como "quero" (ou "ouvir", na música). */
export async function guardarSugestao(tipo: TipoSug, i: ItemSug, estado = tipo === 'musica' ? 'ouvir' : 'quero'): Promise<Resultado<{ id?: string }>> {
  const s = i.salvar ?? {}
  if (tipo === 'filme') return adicionarTitulo({ tmdb_id: s.tmdb_id ?? null, tipo: s.midia === 'serie' ? 'serie' : 'filme', titulo: i.titulo, ano: i.ano, poster: s.poster ?? null, fundo: s.fundo ?? null, estado: estado as 'quero' })
  if (tipo === 'jogo') return adicionarJogo({ igdb_id: s.igdb_id ?? null, titulo: i.titulo, ano: i.ano, capa: s.capa ?? null, fundo: s.fundo ?? null, generos: s.generos ?? [], estudio: s.estudio ?? null, resumo: i.sinopse, estado: estado as 'quero', onde: null })
  if (tipo === 'livro') return adicionarLivro({ isbn: s.isbn ?? null, titulo: i.titulo, autor: s.autor ?? '', capa: s.capa ?? null, paginas: s.paginas ?? null, estado: estado as 'quero', formato: 'fisico' })
  const r = await adicionarAlbum({ spotify_id: s.spotify_id ?? null, titulo: i.titulo, artista: s.artista ?? '', ano: i.ano, capa: s.capa ?? null, link: i.link, servico: 'spotify', estado })
  return r as Resultado<{ id?: string }>
}

/** Onde assistir (na janela da sugestão). */
export async function ondeAssistir(midia: 'filme' | 'serie', id: number): Promise<Resultado<{ onde: string[] }>> {
  try {
    await usuario()
    const j = await tmdbGet<{ results?: { BR?: { flatrate?: { provider_name: string }[] } } }>(`/${midia === 'serie' ? 'tv' : 'movie'}/${Math.floor(id)}/watch/providers`)
    return { onde: (j.results?.BR?.flatrate ?? []).map(p => p.provider_name).slice(0, 3) }
  } catch (e) { return { erro: (e as Error).message } }
}
