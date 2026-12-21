'use server'
// Sugestões dentro das salas (fase 12): fontes reais, sem IA, em fileiras com páginas (rolagem sem fim).
// Filmes/séries: TMDB (recomendações do que você amou, em alta, bem avaliados, estreias). Jogos: IGDB. Livros: Open Library.
// Música: Spotify, partindo do que você ouve lá (mais ouvidos e última música); o Deezer só diz quem se parece com quem e as datas dos aniversários. O pedido em texto livre passa pela IA, que vê só títulos e notas.
import { tmdbGet, IMG } from '@/lib/tmdb'
import { igdbPost, temIgdb } from '@/lib/igdb'
import { imgIgdb, lerJogos } from '@/lib/jogos'
import { spotifyApp, temSpotify } from '@/lib/spotify'
import { itemSp, type ItemSp } from '@/lib/spotify-itens'
import { buscarLivros } from '@/lib/livros-api'
import { normal } from '@/lib/cultura'
import { hojeSP } from '@/lib/linguagem'
import { artistaDz, deezer, parecidosDz, type AlbumDz } from '@/lib/deezer'
import { catalogo, discosDe, doUsuario, type AlbumBruto } from '@/lib/spotify-gosto'
import { POP_EPOCA, POP_HOJE } from '@/lib/pop'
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
  // o que só alguns formatos de fileira mostram: duração (min), data de lançamento, horas para terminar, peso da barra, anos completados, música e o endereço dela para tocar, foto do artista e com quem ele se parece
  min?: number; data?: string; horas?: number; peso?: number; anos?: number; faixa?: string; uri?: string; foto?: string | null; parece?: { nome: string; img: string | null }
}
/** O que deu origem à fileira ("Porque você gostou de X", "Do mesmo estúdio"). */
export type Semente = { titulo: string; img: string | null; nota: number | null; nome?: string; motivo?: string }
export type PaginaSug = { itens: ItemSug[]; mais: boolean; motivo: string; semente?: Semente }

const sementeDe = (pagina: number, n: number) => n ? pagina % n : 0
const hoje = () => hojeSP().data
/** Número do dia: escolhe a semente do dia nas fileiras que partem de um título seu. */
const dia = () => Math.floor(Date.parse(hoje()) / 864e5)
const somaDias = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10)
/** Um de cada lista por vez, sem repetir: a fileira não fica com dez parecidos do mesmo título seguidos. */
function alternar(listas: ItemSug[][]): ItemSug[] {
  const vistos = new Set<string>(), saida: ItemSug[] = []
  for (let i = 0; i < Math.max(0, ...listas.map(l => l.length)); i++) for (const l of listas) { const x = l[i]; if (x && !vistos.has(x.chave)) { vistos.add(x.chave); saida.push(x) } }
  return saida
}
const girar = <T,>(l: T[], n: number, quantos: number) => l.length ? Array.from({ length: Math.min(quantos, l.length) }, (_, i) => l[(n + i) % l.length]) : []

// ---------- Filmes e séries (TMDB) ----------
type BrutoTmdb = { id: number; media_type?: string; title?: string; name?: string; release_date?: string; first_air_date?: string; poster_path?: string | null; backdrop_path?: string | null; vote_average?: number; overview?: string; genre_ids?: number[] }
type PagTmdb = { results: BrutoTmdb[]; total_pages: number }
const GEN_FILME: Record<string, [number, number]> = { acao: [28, 10759], comedia: [35, 35], drama: [18, 18], terror: [27, 9648], ficcao: [878, 10765], animacao: [16, 16], suspense: [53, 80], romance: [10749, 10766] }
function deTmdb(r: BrutoTmdb, midia: 'filme' | 'serie', porque: string | null): ItemSug {
  const data = r.release_date ?? r.first_air_date ?? '', ano = Number(data.slice(0, 4)) || null
  return { chave: `${midia}-${r.id}`, titulo: (r.title ?? r.name) || '', sub: [ano, midia === 'serie' ? 'Série' : 'Filme'].filter(Boolean).join(' · '), img: IMG(r.poster_path ?? null), nota: r.vote_average ? Math.round(r.vote_average * 10) / 10 : null,
    extra: null, porque, link: `https://www.themoviedb.org/${midia === 'serie' ? 'tv' : 'movie'}/${r.id}`, sinopse: r.overview || null, ano, data: data || undefined,
    salvar: { tmdb_id: r.id, midia, poster: r.poster_path ?? null, fundo: r.backdrop_path ?? null } }
}
async function filmes(fileira: string, pagina: number, filtro: string, genero: string): Promise<PaginaSug> {
  const { supabase } = await usuario()
  const meus = ok<{ tmdb_id: number | null; tipo: 'filme' | 'serie'; titulo: string; estado: string; nota: number | null; poster: string | null }[]>(await supabase.from('titulos').select('tmdb_id, tipo, titulo, estado, nota, poster').order('criado_em', { ascending: false }).limit(2000)) ?? []
  const tem = new Set(meus.filter(t => t.tmdb_id).map(t => `${t.tipo}-${t.tmdb_id}`))
  const midias: ('filme' | 'serie')[] = filtro === 'filme' ? ['filme'] : filtro === 'serie' ? ['serie'] : ['filme', 'serie']
  const g = GEN_FILME[genero], rota = (m: string) => m === 'serie' ? 'tv' : 'movie'
  const ok_ = (r: BrutoTmdb, m: 'filme' | 'serie') => !tem.has(`${m}-${r.id}`) && r.poster_path && (!g || (r.genre_ids ?? []).includes(m === 'filme' ? g[0] : g[1]))
  const p = String(pagina + 1)
  const descobrir = async (m: 'filme' | 'serie', q: Record<string, string>, porque: string | null) =>
    (await tmdbGet<PagTmdb>(`/discover/${rota(m)}`, { page: p, include_adult: 'false', ...(g ? { with_genres: String(m === 'filme' ? g[0] : g[1]) } : {}), ...q })).results.filter(r => ok_(r, m)).map(r => deTmdb(r, m, porque))
  const parecidos = async (s: (typeof meus)[number], pg = 1) => (await tmdbGet<PagTmdb>(`/${rota(s.tipo)}/${s.tmdb_id}/recommendations`, { page: String(pg) })).results.filter(r => ok_(r, s.tipo)).map(r => deTmdb(r, s.tipo, `Parecido com ${s.titulo}`))
  const amados = meus.filter(t => t.tmdb_id && (t.nota ?? 0) >= 4 && midias.includes(t.tipo)).sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)).slice(0, 24)

  if (fileira === 'voce') {
    const base = amados.length ? amados : meus.filter(t => t.tmdb_id && midias.includes(t.tipo)).slice(0, 12)
    if (!base.length) return filmes('bem', pagina, filtro, genero)
    const itens = alternar(await Promise.all(girar(base, dia() * 4, 4).map(s => parecidos(s).catch(() => []))))
    return itens.length ? { itens: itens.slice(0, 12), mais: false, motivo: '' } : filmes('bem', 0, filtro, genero)
  }
  if (fileira === 'porque') {
    const s = amados.length ? amados[(dia() * 4 + 4) % amados.length] : null
    if (!s) return { itens: [], mais: false, motivo: '' }
    return { itens: await parecidos(s, pagina + 1), mais: pagina < 1, motivo: '', semente: { titulo: s.titulo, img: IMG(s.poster), nota: s.nota } }
  }
  if (fileira === 'noite') { // até 100 minutos: cabe numa noite, a partir da hora em que se olha
    if (filtro === 'serie') return { itens: [], mais: false, motivo: '' }
    const l = await descobrir('filme', { page: String(dia() % 5 + 1), 'with_runtime.gte': '70', 'with_runtime.lte': '100', 'vote_count.gte': '400', 'vote_average.gte': '6.8', sort_by: 'popularity.desc' }, 'Curto, cabe numa noite')
    const com = await Promise.all(l.slice(0, 8).map(async i => ({ ...i, min: (await tmdbGet<{ runtime?: number }>(`/movie/${i.salvar.tmdb_id}`).catch(() => null))?.runtime || undefined })))
    return { itens: com.filter(i => i.min && i.min <= 100).slice(0, 5).sort((a, b) => a.min! - b.min!), mais: false, motivo: '' }
  }
  if (fileira === 'estreias') {
    const de = somaDias(hoje(), -10), ate = somaDias(hoje(), 45)
    const rs = await Promise.all((filtro === 'serie' ? ['serie'] as const : ['filme'] as const).map(m => m === 'filme'
      ? descobrir(m, { region: 'BR', with_release_type: '2|3', 'release_date.gte': de, 'release_date.lte': ate, sort_by: 'popularity.desc' }, 'Estreia nos cinemas')
      : descobrir(m, { 'first_air_date.gte': de, 'first_air_date.lte': ate, sort_by: 'popularity.desc' }, 'Série nova')))
    return { itens: rs.flat().filter(i => i.data && i.data >= de && i.data <= ate).sort((a, b) => a.data!.localeCompare(b.data!)), mais: false, motivo: '' }
  }
  if (fileira === 'brasil') {
    const rs = await Promise.all(midias.map(m => descobrir(m, { with_origin_country: 'BR', 'vote_count.gte': m === 'filme' ? '60' : '20', sort_by: 'popularity.desc' }, 'Feito no Brasil')))
    return { itens: alternar(rs), mais: rs.some(l => l.length > 3) && pagina < 8, motivo: '' }
  }
  if (fileira === 'alta') {
    const j = await tmdbGet<PagTmdb>(filtro === 'todos' ? '/trending/all/week' : `/trending/${rota(filtro)}/week`, { page: p })
    const itens = j.results.filter(r => r.media_type !== 'person').map(r => [r, r.media_type === 'tv' || filtro === 'serie' ? 'serie' : 'filme'] as const).filter(([r, m]) => ok_(r, m)).map(([r, m]) => deTmdb(r, m, 'Em alta esta semana'))
    return { itens, mais: g ? pagina < 4 : false, motivo: '' }
  }
  const rs = await Promise.all(midias.map(async m => (await descobrir(m, { sort_by: 'vote_average.desc', 'vote_count.gte': m === 'serie' ? '800' : '2500' }, 'Um dos mais bem avaliados no TMDB'))))
  return { itens: rs.flat().sort((a, b) => (b.nota ?? 0) - (a.nota ?? 0)), mais: pagina < 20, motivo: '' }
}

// ---------- Jogos (IGDB) ----------
const CAMPOS = 'fields name,first_release_date,cover.image_id,artworks.image_id,screenshots.image_id,genres.name,platforms.abbreviation,summary,involved_companies.company.name,involved_companies.developer,aggregated_rating,total_rating,total_rating_count,url;'
const GEN_JOGO: Record<string, number> = { rpg: 12, aventura: 31, tiro: 5, estrategia: 15, indie: 32, plataforma: 8, luta: 4, corrida: 10 }
async function jogos(fileira: string, pagina: number, filtro: string, genero: string): Promise<PaginaSug> {
  if (!temIgdb()) throw new Error('O IGDB ainda não está ligado no servidor (TWITCH_CLIENT_ID e TWITCH_CLIENT_SECRET).')
  const { supabase } = await usuario()
  const meus = ok<{ igdb_id: number | null; titulo: string; estado: string; nota: number | null; capa: string | null; estudio: string | null }[]>(await supabase.from('jogos').select('igdb_id, titulo, estado, nota, capa, estudio').order('criado_em', { ascending: false }).limit(2000)) ?? []
  const tem = new Set(meus.map(j => j.igdb_id).filter(Boolean))
  const agora = Math.floor(Date.now() / 1000), N = 24, off = pagina * N
  const onde = [filtro === 'pc' ? 'platforms = (6)' : null, GEN_JOGO[genero] ? `genres = (${GEN_JOGO[genero]})` : null, 'version_parent = null', 'cover != null'].filter(Boolean).join(' & ')
  const nada: PaginaSug = { itens: [], mais: false, motivo: '' }
  const amados = meus.filter(j => j.igdb_id && ((j.nota ?? 0) >= 4 || j.estado === 'zerei' || j.estado === 'jogando') && (j.nota == null || j.nota >= 3)).slice(0, 24)
  const verbo = (s: (typeof meus)[number]) => s.estado === 'jogando' ? 'está jogando' : s.estado === 'zerei' ? 'zerou' : 'gostou de'
  if (fileira === 'voce' || fileira === 'porque') {
    if (!amados.length) return fileira === 'voce' ? jogos('bem', pagina, filtro, genero) : nada
    const bons = amados.filter(j => (j.nota ?? 0) >= 4)
    const sementes = fileira === 'voce' ? girar(amados, dia() * 4, 4) : girar(bons.length ? bons : amados, dia() * 4 + 4, 1)
    const sim = await igdbPost('games', `fields similar_games; where id = (${sementes.map(s => s.igdb_id).join(',')}); limit 10;`) as { id: number; similar_games?: number[] }[]
    const ids = [...new Set(sim.flatMap(s => s.similar_games ?? []))].filter(i => !tem.has(i))
    const s = sementes[0], semente = { titulo: s.titulo, img: imgIgdb(s.capa), nota: s.nota }
    if (!ids.length) return fileira === 'voce' ? jogos('bem', 0, filtro, genero) : nada
    const todos = deIgdb(await igdbPost('games', `${CAMPOS} where id = (${ids.join(',')}) & ${onde}; limit 60;`), tem, '')
    const itens = alternar(sementes.map(x => { const l = new Set(sim.find(y => y.id === x.igdb_id)?.similar_games ?? []); return todos.filter(i => l.has(i.salvar.igdb_id!)).map(i => ({ ...i, porque: `Parecido com ${x.titulo}` })) }))
    return itens.length || fileira !== 'voce' ? { itens: itens.slice(0, 12), mais: false, motivo: '', semente } : jogos('bem', 0, filtro, genero)
  }
  if (fileira === 'curtos') { // tempo médio de quem terminou, contado pelos jogadores no IGDB
    const t = await igdbPost('game_time_to_beats', 'fields game_id,normally; where normally >= 3600 & normally <= 36000 & count > 3; sort count desc; limit 400;') as { game_id: number; normally: number }[]
    const horas = new Map(t.map(x => [x.game_id, Math.max(1, Math.round(x.normally / 3600))])), ids = [...horas.keys()].filter(i => !tem.has(i))
    if (!ids.length) return nada
    const l = deIgdb(await igdbPost('games', `${CAMPOS} where id = (${ids.join(',')}) & ${onde} & total_rating > 74; sort total_rating_count desc; limit 60;`), tem, 'Dá para zerar em poucas noites')
    return { itens: girar(l, dia() * 12, 12).map(i => ({ ...i, horas: horas.get(i.salvar.igdb_id!) })).sort((a, b) => a.horas! - b.horas!), mais: false, motivo: '' }
  }
  if (fileira === 'breve') {
    const l = deIgdb(await igdbPost('games', `${CAMPOS} where ${onde} & first_release_date > ${agora + 86400} & first_release_date < ${agora + 200 * 86400} & hypes > 8; sort hypes desc; limit 12;`), tem, 'Chega em breve')
    return { itens: l.sort((a, b) => (a.data ?? '').localeCompare(b.data ?? '')), mais: false, motivo: '' }
  }
  if (fileira === 'estudio') {
    const s = girar(amados.filter(j => j.estudio), dia(), 1)[0]
    if (!s) return nada
    const itens = deIgdb(await igdbPost('games', `${CAMPOS} where ${onde} & involved_companies.company.name = "${s.estudio!.replace(/["\\]/g, ' ')}" & involved_companies.developer = true; sort total_rating_count desc; limit 12;`), tem, `De ${s.estudio}`)
    return { itens, mais: false, motivo: '', semente: { titulo: s.titulo, nome: s.estudio!, img: imgIgdb(s.capa), nota: s.nota, motivo: `Quem fez ${s.titulo}, que você ${verbo(s).replace('gostou de', 'curtiu')}` } }
  }
  let corpo = '', porque = ''
  if (fileira === 'alta') { corpo = `${CAMPOS} where ${onde} & first_release_date > ${agora - 365 * 86400} & total_rating_count > 15; sort total_rating_count desc; limit 10;`; porque = 'Um dos mais comentados do ano' }
  else if (fileira === 'novos') { corpo = `${CAMPOS} where ${onde} & first_release_date > ${agora - 90 * 86400} & first_release_date < ${agora} & hypes > 3; sort first_release_date desc; limit ${N}; offset ${off};`; porque = 'Lançamento' }
  else { corpo = `${CAMPOS} where ${onde} & aggregated_rating_count > 8 & aggregated_rating > 80; sort aggregated_rating desc; limit ${N}; offset ${off};`; porque = 'Aclamado pela crítica' }
  const bruto = await igdbPost('games', corpo)
  return { itens: deIgdb(bruto, tem, porque), mais: Array.isArray(bruto) && bruto.length === N && pagina < 15, motivo: '' }
}
function deIgdb(bruto: unknown, tem: Set<number | null>, porque: string): ItemSug[] {
  const notas = new Map((Array.isArray(bruto) ? bruto as { id: number; aggregated_rating?: number; total_rating?: number; total_rating_count?: number; first_release_date?: number; url?: string }[] : []).map(b => [b.id, b]))
  return lerJogos(bruto).filter(j => !tem.has(j.igdb_id)).map(j => {
    const b = notas.get(j.igdb_id), n = b?.aggregated_rating ?? b?.total_rating ?? null
    return { chave: `jogo-${j.igdb_id}`, titulo: j.titulo, sub: [j.ano, j.generos[0]].filter(Boolean).join(' · '), img: imgIgdb(j.capa), nota: n ? Math.round(n) : null,
      extra: j.plataformas.includes('PC') ? 'PC' : j.plataformas[0] ?? null, porque, link: b?.url ?? null, sinopse: j.resumo, ano: j.ano,
      data: b?.first_release_date ? new Date(b.first_release_date * 1000).toISOString().slice(0, 10) : undefined, peso: b?.total_rating_count ?? 0,
      salvar: { igdb_id: j.igdb_id, capa: j.capa, fundo: j.fundo, generos: j.generos, estudio: j.estudio } }
  })
}

// ---------- Livros (Open Library) ----------
type DocOL = { key?: string; title?: string; author_name?: string[]; first_publish_year?: number; cover_i?: number; isbn?: string[]; number_of_pages_median?: number; ratings_average?: number; subject_key?: string[] }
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
  const meus = ok<{ titulo: string; autor: string; estado: string; nota: number | null; capa: string | null }[]>(await supabase.from('livros').select('titulo, autor, estado, nota, capa').order('criado_em', { ascending: false }).limit(2000)) ?? []
  const tem = new Set(meus.map(l => normal(l.titulo)))
  const N = 24, sub = GEN_LIVRO[genero]
  const nada: PaginaSug = { itens: [], mais: false, motivo: '' }
  const fora = (x: ItemSug | null): x is ItemSug => Boolean(x) && !tem.has(normal(x!.titulo))
  /** Busca na Open Library, com o gênero escolhido somado, do mais bem avaliado para o menos. */
  const buscar = async (q: string, porque: string, pg = pagina) => {
    const j = await ol<{ docs?: DocOL[] }>(`https://openlibrary.org/search.json?q=${encodeURIComponent(q + (sub ? ` subject_key:${sub}` : ''))}&sort=rating&limit=${N}&page=${pg + 1}&fields=${CAMPOS_OL}`)
    if (!j) throw new Error('A Open Library não respondeu.')
    return { itens: (j.docs ?? []).map(d => deOL(d, porque)).filter(fora), mais: (j.docs?.length ?? 0) >= N && pagina < 15, motivo: '' }
  }
  const lidos = meus.filter(l => l.autor && ((l.nota ?? 0) >= 4 || ((l.estado === 'lido' || l.estado === 'lendo') && l.nota == null)))
  const autorDe = (l: { autor: string }) => l.autor.split(',')[0].trim()
  if (fileira === 'voce') {
    const autores = girar([...new Set(lidos.map(autorDe))], dia() * 4, 4)
    if (!autores.length) return livros('bem', pagina, _filtro, genero)
    const itens = alternar(await Promise.all(autores.map(a => buscar(`author:"${a.replace(/"/g, '')}"`, `Mais de ${a}`, 0).then(r => r.itens, () => []))))
    return itens.length ? { itens: itens.slice(0, 12), mais: false, motivo: '' } : livros('bem', 0, _filtro, genero)
  }
  if (fileira === 'porque') {
    const s = girar(lidos, dia() * 4 + 4, 1)[0]
    if (!s) return nada
    const a = autorDe(s)
    const d = (await ol<{ docs?: DocOL[] }>(`https://openlibrary.org/search.json?title=${encodeURIComponent(s.titulo)}&author=${encodeURIComponent(a)}&limit=3&fields=key,subject_key`))?.docs?.find(x => x.subject_key?.length)
    const assuntos = (d?.subject_key ?? []).filter(x => /^[a-z_]{5,40}$/.test(x) && !/^(fiction|general|accessible_book|protected_daisy|in_library|large_type|open_library|translations|literature|reading_level|new_york_times|nyt|long_now)/.test(x)).slice(0, 4)
    const semente = { titulo: s.titulo, img: s.capa, nota: s.nota }
    if (assuntos.length) {
      const r = await buscar(assuntos.length > 1 ? `(${assuntos.map(x => `subject_key:${x}`).join(' OR ')}) ratings_count:[20 TO *]` : `subject_key:${assuntos[0]} ratings_count:[20 TO *]`, `Parecido com ${s.titulo}`)
      if (r.itens.length || pagina) return { ...r, semente }
    }
    return { ...await buscar(`author:"${a.replace(/"/g, '')}"`, `Mais de ${a}`), semente }
  }
  if (fileira === 'alta') {
    const j = await ol<{ works?: DocOL[] }>(`https://openlibrary.org/trending/weekly.json?limit=${N}`)
    if (!j) throw new Error('A Open Library não respondeu.')
    return { itens: (j.works ?? []).map(d => deOL(d, 'Em alta esta semana')).filter(fora), mais: false, motivo: '' }
  }
  if (fileira === 'finos') return { ...await buscar('language:por number_of_pages_median:[40 TO 200] ratings_count:[10 TO *]', 'Fino: até 200 páginas', dia() % 3), mais: false }
  if (fileira === 'cordel') return buscar('subject_key:brazilian_literature language:por ratings_count:[3 TO *]', 'Literatura brasileira')
  if (fileira.startsWith('dec')) { const d = Number(fileira.slice(3)) || 1950; return buscar(`first_publish_year:[${d} TO ${d + 9}] language:por ratings_count:[15 TO *]`, `Publicado nos anos ${d}`) }
  if (fileira === 'pt') return buscar('language:por ratings_count:[15 TO *]', 'Tem edição em português')
  return buscar(`${sub ? '' : 'subject_key:fiction '}ratings_count:[80 TO *]`, 'Muito bem avaliado pelos leitores')
}

// ---------- Música (Spotify e Deezer) ----------
const GEN_MUSICA = ['mpb', 'rock', 'pop', 'jazz', 'hip-hop', 'indie', 'samba', 'eletronica']
function deSp(a: ItemSp, porque: string): ItemSug {
  return { chave: `sp-${a.id}`, titulo: a.nome, sub: [a.artista ?? a.sub, a.ano].filter(Boolean).join(' · '), img: a.capa, nota: null, extra: null, porque, link: a.link, sinopse: null, ano: a.ano ?? null,
    salvar: { spotify_id: a.id, artista: a.artista ?? a.sub, capa: a.capa } }
}
type FaixaBruta = { id: string; uri: string; name: string; artists?: { name: string }[]; album?: AlbumBruto }
type ArtistaOuvido = { nome: string; foto: string | null; generos: string[] }
const deBruto = (b: AlbumBruto, porque: string): ItemSug | null => { const a = itemSp({ ...b, type: 'album' }); return a ? { ...deSp(a, porque), data: b.release_date?.length === 10 ? b.release_date : undefined } : null }
const deFaixa = (f: FaixaBruta, porque: string): ItemSug | null => { const a = f.album && deBruto(f.album, porque); return a ? { ...a, chave: `fx-${f.id}`, faixa: f.name, uri: f.uri, salvar: { ...a.salvar, artista: f.artists?.[0]?.name ?? a.salvar.artista } } : null }
const cheio = <T,>(x: T | null | undefined): x is T => x != null
/** Ao vivo, remix, trilha comentada… vão para o fim: a primeira escolha é o disco de verdade. */
const secundario = (n: string) => /\b(ao vivo|live|remix(es|ed)?|karaok[eê]|instrumental|commentary|acoustic|ac[uú]stico|sped up|tour)\b/i.test(n)

async function musica(fileira: string, pagina: number, _filtro: string, genero: string): Promise<PaginaSug> {
  const { supabase, userId } = await usuario()
  if (!temSpotify()) throw new Error('O Spotify ainda não está ligado no servidor.')
  const meus = ok<{ spotify_id: string | null; titulo: string; artista: string; nota: number | null; capa: string | null; estado: string }[]>(await supabase.from('albuns').select('spotify_id, titulo, artista, nota, capa, estado').order('criado_em', { ascending: false }).limit(2000)) ?? []
  const tem = new Set(meus.map(a => a.spotify_id).filter(Boolean)), nomes = new Set(meus.map(a => normal(`${a.artista} ${a.titulo}`)))
  const novo = (i: ItemSug) => !tem.has(i.salvar.spotify_id ?? '') && !nomes.has(normal(`${i.salvar.artista} ${i.titulo}`))
  const nada: PaginaSug = { itens: [], mais: false, motivo: '' }
  const uma = (itens: ItemSug[], semente?: Semente): PaginaSug => { const v = new Set<string>(); return { itens: itens.filter(i => !v.has(i.chave) && Boolean(v.add(i.chave))), mais: false, motivo: '', semente } }
  const principal = (a: { artista: string }) => a.artista.split(',')[0].trim()

  /** Quem você mais ouve no Spotify; sem a permissão, os artistas da sua lista (nota e número de discos). */
  const ouvidos = async (periodos: string[], n: number): Promise<ArtistaOuvido[]> => {
    const l = await Promise.all(periodos.map(p => doUsuario<{ items?: { name: string; images?: { url: string }[]; genres?: string[] }[] }>(userId, `/me/top/artists?time_range=${p}&limit=30`)))
    const v = new Map<string, ArtistaOuvido>()
    for (let i = 0; i < 30; i++) for (const x of l) { const a = x?.items?.[i]; if (a && !v.has(normal(a.name))) v.set(normal(a.name), { nome: a.name, foto: a.images?.[1]?.url ?? a.images?.[0]?.url ?? null, generos: a.genres ?? [] }) }
    if (!v.size) {
      const peso = new Map<string, number>(); for (const a of meus) if (a.artista) peso.set(principal(a), (peso.get(principal(a)) ?? 0) + (a.nota ?? 3))
      for (const [nome] of [...peso].sort((a, b) => b[1] - a[1])) v.set(normal(nome), { nome, foto: meus.find(m => principal(m) === nome)?.capa ?? null, generos: [] })
    }
    return [...v.values()].slice(0, n)
  }
  const maisTocadas = async (periodo: string, n: number) => (await doUsuario<{ items?: FaixaBruta[] }>(userId, `/me/top/tracks?time_range=${periodo}&limit=${n}`))?.items ?? []
  /** O que um grupo de artistas lançou nos últimos dias, do mais novo para o mais antigo. */
  const lancados = async (artistas: string[], dias: number, porque: (a: string) => string) => {
    const de = somaDias(hoje(), -dias), anos = `${de.slice(0, 4)}-${hoje().slice(0, 4)}`
    const l = await Promise.all(artistas.map(async a => (await discosDe(a, anos)).filter(b => (b.release_date ?? '') >= de && (b.release_date ?? '') <= hoje() && !secundario(b.name)).map(b => deBruto(b, porque(a))).filter(cheio).filter(novo)
      .sort((x, y) => (y.data ?? '').localeCompare(x.data ?? '')).slice(0, 3)))
    return l.flat().sort((x, y) => (y.data ?? '').localeCompare(x.data ?? ''))
  }
  /** Um disco de cada artista, para quem não conhece. */
  const umDisco = async (artista: string, porque: string) => {
    const l = (await discosDe(artista)).filter(b => b.album_type !== 'compilation').sort((a, b) => Number(secundario(a.name)) - Number(secundario(b.name)) || Number(b.album_type === 'album') - Number(a.album_type === 'album'))
    return l.map(b => deBruto(b, porque)).filter(cheio).find(novo) ?? null
  }

  if (fileira === 'voce') { // novos dos seus artistas
    const artistas = (await ouvidos(['short_term', 'medium_term'], 24)).map(a => a.nome)
    if (!artistas.length) return nada
    const l = await lancados(artistas, 120, a => `Novo de ${a}`)
    return uma((l.length >= 4 ? l : await lancados(artistas, 365, a => `Novo de ${a}`)).slice(0, 14))
  }
  if (fileira === 'alta') return uma((await maisTocadas('short_term', 12)).map((f, k) => deFaixa(f, `Sua ${k + 1}ª mais tocada do mês`)).filter(cheio))
  if (fileira === 'semana') { // lançamentos pop
    const l = await lancados(POP_HOJE, 45, a => `Lançamento de ${a}`)
    return uma(l.length >= 8 ? l : await lancados(POP_HOJE, 150, a => `Lançamento de ${a}`))
  }
  if (fileira === 'redescubra') {
    const [antes, meio, agora] = await Promise.all([maisTocadas('long_term', 50), maisTocadas('medium_term', 50), maisTocadas('short_term', 50)])
    const recentes = new Set([...meio, ...agora].map(f => f.id))
    return uma(girar(antes.filter(f => !recentes.has(f.id)), dia() * 10, 10).map(f => deFaixa(f, 'Você ouvia muito e parou')).filter(cheio))
  }
  if (fileira === 'faltam') {
    const l = await Promise.all(girar(await ouvidos(['medium_term', 'long_term'], 24), dia() * 6, 6).map(async a => (await discosDe(a.nome)).filter(b => b.album_type === 'album' && !secundario(b.name)).map(b => deBruto(b, `Mais de ${a.nome}`)).filter(cheio).filter(novo).slice(0, 3).map(i => ({ ...i, foto: a.foto, salvar: { ...i.salvar, artista: a.nome } }))))
    return uma(l.flat())
  }
  if (fileira === 'ouviu' || fileira === 'porque') {
    let s: Semente | null = null, nome = ''
    if (fileira === 'ouviu') {
      const f = (await doUsuario<{ items?: { track?: FaixaBruta }[] }>(userId, '/me/player/recently-played?limit=1'))?.items?.[0]?.track
      nome = f?.artists?.[0]?.name ?? ''
      if (f && nome) s = { titulo: nome, img: f.album?.images?.[1]?.url ?? f.album?.images?.[0]?.url ?? null, nota: null, nome: f.name }
    } else {
      const amados = meus.filter(a => (a.nota ?? 0) >= 4), d = girar(amados.length ? amados : meus.filter(a => a.estado === 'ouvi'), dia() * 4 + 2, 1)[0]
      if (d) { nome = principal(d); s = { titulo: d.titulo, img: d.capa, nota: d.nota } }
    }
    const a = s && await artistaDz(nome)
    if (!s || !a) return nada
    return uma((await Promise.all((await parecidosDz(a.id, 12)).map(x => umDisco(x.name, `Parecido com ${s.titulo}`)))).filter(cheio), s)
  }
  if (fileira === 'parecidos') {
    const todos = await ouvidos(['medium_term', 'long_term'], 40), meusNomes = new Set(todos.map(a => normal(a.nome)))
    const l = await Promise.all(girar(todos.slice(0, 16), dia() * 4, 4).map(async eu => {
      const a = await artistaDz(eu.nome); if (!a) return []
      const outros = (await parecidosDz(a.id, 8)).filter(x => !meusNomes.has(normal(x.name))).slice(0, 3)
      return (await Promise.all(outros.map(async o => { const d = await umDisco(o.name, `Parecido com ${eu.nome}`); return d && { ...d, foto: o.picture_medium ?? null, parece: { nome: eu.nome, img: eu.foto }, salvar: { ...d.salvar, artista: o.name } } }))).filter(cheio)
    }))
    return uma(alternar(l))
  }
  if (fileira === 'anos') { // discos dos seus artistas que completam 5, 10, 15… anos no mês de hoje
    const [ano, mes] = hoje().split('-').map(Number)
    const l = (await Promise.all((await ouvidos(['medium_term', 'long_term'], 24)).map(async eu => {
      const a = await artistaDz(eu.nome); if (!a) return []
      return ((await deezer<{ data?: AlbumDz[] }>(`/artist/${a.id}/albums?limit=100`))?.data ?? []).filter(d => { const [y, m, dd] = (d.release_date ?? '').split('-').map(Number), n = ano - y
        return d.record_type === 'album' && m === mes && !(m === 1 && dd === 1) && n >= 5 && n % 5 === 0 && !secundario(d.title) }).map(d => ({ titulo: d.title, artista: eu.nome, anos: ano - Number(d.release_date!.slice(0, 4)) }))
    }))).flat().sort((a, b) => Number(b.anos % 10 === 0) - Number(a.anos % 10 === 0) || b.anos - a.anos).slice(0, 12)
    return uma((await Promise.all(l.map(async d => { const a = await noSpotify('album', d.titulo, d.artista); return a ? { ...deSp(a, `Faz ${d.anos} anos este mês`), anos: d.anos } : null }))).filter(cheio).filter(novo))
  }
  if (fileira.startsWith('epo')) { // pop por época
    const d = Number(fileira.slice(3)), artistas = POP_EPOCA[d]
    if (!artistas) return nada
    const l = await Promise.all(girar(artistas, dia() * 3, artistas.length).map(async a => (await discosDe(a, `${d}-${d + 9}`)).filter(b => b.album_type === 'album' && !secundario(b.name)).map(b => deBruto(b, `Pop dos anos ${d}`)).filter(cheio).filter(novo).slice(0, 2)))
    return uma(alternar(l))
  }
  if (fileira === 'playlists') {
    const eu = await ouvidos(['short_term', 'medium_term'], 12), generos = [...new Set(eu.flatMap(a => a.generos))].slice(0, 2)
    const pedidos = [`pop hits ${hoje().slice(0, 4)}`, 'pop brasil', ...(generos.length ? generos : girar(eu, dia(), 2).map(a => `${a.nome} mix`))]
    const l = await Promise.all(pedidos.map(async q => ((await catalogo<{ playlists?: { items?: unknown[] } }>('/search', { q, type: 'playlist', limit: '10', market: 'BR' }).catch(() => null))?.playlists?.items ?? []).map(itemSp).filter(cheio).filter(p => p.capa).slice(0, 6)
      .map((p): ItemSug => ({ chave: `pl-${p.id}`, titulo: p.nome, sub: p.sub, img: p.capa, nota: null, extra: null, porque: null, link: p.link, sinopse: null, ano: null, uri: p.uri, salvar: {} }))))
    return uma(alternar(l))
  }
  if (fileira === 'genero') {
    const gn = GEN_MUSICA.includes(genero) ? genero : 'mpb'
    const j = await catalogo<{ tracks?: { items?: FaixaBruta[]; next: string | null } }>('/search', { q: `genre:"${gn === 'eletronica' ? 'electronic' : gn}"`, type: 'track', limit: '10', offset: String(pagina * 10), market: 'BR' })
    return { ...uma((j.tracks?.items ?? []).map(t => t?.album ? deBruto(t.album, `Gênero: ${gn}`) : null).filter(cheio).filter(novo)), mais: Boolean(j.tracks?.next) && pagina < 30 }
  }
  return nada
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

async function noSpotify(tipo: 'album' | 'track', titulo: string, artista: string): Promise<ItemSp | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const j = await catalogo<Record<string, { items: any[] } | undefined>>('/search', { q: `${titulo.replace(/\s*\((feat|ao vivo).*$/i, '')} ${artista}`, type: tipo, limit: '5', market: 'BR' })
    const l = (j[`${tipo}s`]?.items ?? []).map(itemSp).filter((x): x is ItemSp => Boolean(x)), a = normal(artista)
    return l.find(x => normal(x.artista ?? '').includes(a) || a.includes(normal((x.artista ?? '').split(',')[0]))) ?? null
  } catch { return null }
}
/** Acha no Spotify o que veio de outra fonte (uma sugestão da IA sem o disco). */
export async function acharNoSpotify(tipo: 'album' | 'track', titulo: string, artista: string): Promise<Resultado<{ item: ItemSp | null }>> {
  try { await usuario(); return { item: temSpotify() ? await noSpotify(tipo === 'track' ? 'track' : 'album', texto(titulo, 200) ?? '', texto(artista, 200) ?? '') : null } } catch (e) { return { erro: (e as Error).message } }
}

/** A playlist que a IA montou: acha cada música no Spotify (capa e tocar), na mesma ordem. */
export async function acharFaixas(l: { titulo: string; artista: string }[]): Promise<Resultado<{ itens: (ItemSp | null)[] }>> {
  try { await usuario(); return { itens: temSpotify() ? await Promise.all(l.slice(0, 15).map(f => noSpotify('track', texto(f.titulo, 200) ?? '', texto(f.artista, 200) ?? ''))) : [] } } catch (e) { return { erro: (e as Error).message } }
}

export type FaixaAlbum = { uri: string; nome: string; ms: number }
/** As músicas de um álbum do Spotify, para o painel. */
export async function faixasDoAlbum(id: string): Promise<Resultado<{ faixas: FaixaAlbum[] }>> {
  try {
    await usuario()
    if (!temSpotify() || !/^[A-Za-z0-9]{10,40}$/.test(id)) return { faixas: [] }
    const j = await spotifyApp<{ items?: { uri: string; name: string; duration_ms: number }[] }>(`/albums/${id}/tracks`, { limit: '50', market: 'BR' })
    return { faixas: (j.items ?? []).map(f => ({ uri: f.uri, nome: f.name, ms: f.duration_ms })) }
  } catch (e) { return { erro: (e as Error).message } }
}

/** Resumo de um livro: Google Books em português; sem ele, o texto da Open Library. */
export async function resumoDoLivro(titulo: string, autor: string, obra?: string | null): Promise<Resultado<{ resumo: string | null }>> {
  try {
    await usuario()
    const chave = process.env.GOOGLE_BOOKS_KEY ? `&key=${process.env.GOOGLE_BOOKS_KEY}` : ''
    const g = await ol<{ items?: { volumeInfo?: { description?: string } }[] }>(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(`intitle:${texto(titulo, 150) ?? ''} inauthor:${(texto(autor, 100) ?? '').split(',')[0]}`)}&langRestrict=pt&maxResults=5${chave}`)
    let r = g?.items?.map(i => i.volumeInfo?.description).find(Boolean) ?? null
    const k = obra?.match(/\/works\/OL\d+W$/)?.[0]
    if (!r && k) { const d = (await ol<{ description?: string | { value?: string } }>(`https://openlibrary.org${k}.json`))?.description; r = (typeof d === 'string' ? d : d?.value) ?? null }
    return { resumo: r?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900) || null }
  } catch (e) { return { erro: (e as Error).message } }
}

/** Quantas horas leva quem termina o jogo (média contada pelos jogadores no IGDB). */
export async function horasDoJogo(id: number): Promise<Resultado<{ horas: number | null }>> {
  try {
    await usuario()
    if (!temIgdb()) return { horas: null }
    const t = await igdbPost('game_time_to_beats', `fields normally; where game_id = ${Math.floor(id)}; limit 1;`) as { normally?: number }[]
    return { horas: t[0]?.normally ? Math.max(1, Math.round(t[0].normally / 3600)) : null }
  } catch (e) { return { erro: (e as Error).message } }
}
