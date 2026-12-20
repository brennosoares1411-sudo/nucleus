// TMDB (filmes e séries). Chave só no servidor: TMDB_TOKEN (o "Token de Acesso de Leitura da API", começa com eyJ).
// Termos: uso pessoal e não comercial, com o crédito ao TMDB na tela; "onde assistir" vem do JustWatch, que também pede crédito.
import { proximoEpisodio, type Candidato, type SerieTmdb } from '@/lib/cultura'

const BASE = 'https://api.themoviedb.org/3'
export const IMG = (p: string | null, tam = 'w342') => p ? `https://image.tmdb.org/t/p/${tam}${p}` : null

export const temTmdb = () => Boolean(process.env.TMDB_TOKEN)
async function pegar<T>(caminho: string, params: Record<string, string> = {}): Promise<T> {
  if (!process.env.TMDB_TOKEN) throw new Error('Falta a chave do TMDB no servidor (TMDB_TOKEN). Veja TESTES.md, "Antes de testar".')
  const r = await fetch(`${BASE}${caminho}?${new URLSearchParams({ language: 'pt-BR', ...params })}`, { headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, Accept: 'application/json' }, cache: 'no-store' })
  if (r.status === 429) throw new Error('O TMDB pediu para esperar um pouco; tente de novo em instantes.')
  if (!r.ok) throw new Error(`TMDB respondeu ${r.status}.`)
  return r.json() as Promise<T>
}

export type Resultado = Candidato & { tipo: 'filme' | 'serie'; poster: string | null; fundo: string | null }
type Bruto = { id: number; media_type?: string; title?: string; name?: string; original_title?: string; original_name?: string; release_date?: string; first_air_date?: string; poster_path?: string | null; backdrop_path?: string | null }
const paraResultado = (r: Bruto, tipo: 'filme' | 'serie'): Resultado => ({
  id: r.id, tipo, titulo: (r.title ?? r.name) || '', original: r.original_title ?? r.original_name ?? null,
  ano: Number((r.release_date ?? r.first_air_date ?? '').slice(0, 4)) || null, poster: r.poster_path ?? null, fundo: r.backdrop_path ?? null,
})

export async function buscarTitulos(q: string, pagina = 1): Promise<{ achados: Resultado[]; mais: boolean }> {
  const j = await pegar<{ results: Bruto[]; total_pages?: number }>('/search/multi', { query: q, include_adult: 'false', page: String(pagina) })
  return { achados: j.results.filter(r => r.media_type === 'movie' || r.media_type === 'tv').map(r => paraResultado(r, r.media_type === 'tv' ? 'serie' : 'filme')), mais: pagina < (j.total_pages ?? 1) && pagina < 20 }
}

/** Candidatos de filme para casar um filme do Letterboxd (nome e ano). */
export async function candidatosDeFilme(nome: string, ano: number | null): Promise<Resultado[]> {
  const j = await pegar<{ results: Bruto[] }>('/search/movie', { query: nome, include_adult: 'false', ...(ano ? { year: String(ano) } : {}) })
  return j.results.slice(0, 8).map(r => paraResultado(r, 'filme'))
}

export type Detalhe = { elenco: string[]; provedores: string[]; sinopse: string | null; temporadas: { numero: number; episodios: number }[]; proximo: { data: string; info: string } | null }
export async function detalheDe(tipo: 'filme' | 'serie', id: number): Promise<Detalhe> {
  type D = SerieTmdb & { overview?: string; credits?: { cast?: { name: string }[] }; 'watch/providers'?: { results?: Record<string, { flatrate?: { provider_name: string }[] }> }; seasons?: { season_number: number; episode_count: number }[] }
  const d = await pegar<D>(`/${tipo === 'filme' ? 'movie' : 'tv'}/${id}`, { append_to_response: 'credits,watch/providers' })
  return {
    elenco: (d.credits?.cast ?? []).slice(0, 6).map(c => c.name), sinopse: d.overview || null,
    provedores: (d['watch/providers']?.results?.BR?.flatrate ?? []).map(p => p.provider_name),
    temporadas: (d.seasons ?? []).filter(s => s.season_number > 0).map(s => ({ numero: s.season_number, episodios: s.episode_count })),
    proximo: tipo === 'serie' ? proximoEpisodio(d) : null,
  }
}

/** Próximo episódio de cada série (usado todo dia para as que estou vendo). */
export async function proximoDaSerie(id: number) { return proximoEpisodio(await pegar<SerieTmdb>(`/tv/${id}`)) }

/** Imagem de fundo (backdrop) de um título, para a tela do cinema. */
export async function fundoDe(tipo: 'filme' | 'serie', id: number) {
  return (await pegar<{ backdrop_path?: string | null }>(`/${tipo === 'filme' ? 'movie' : 'tv'}/${id}`)).backdrop_path ?? null
}

/** Pedido cru ao TMDB (sugestões: recomendações, em alta, descobrir). */
export const tmdbGet = <T,>(caminho: string, params: Record<string, string> = {}) => pegar<T>(caminho, params)
