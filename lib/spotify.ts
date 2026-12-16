// Spotify (Web API). Segredos só no servidor: SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET.
import { itemSp, type ItemSp } from './spotify-itens'
// Modo de desenvolvimento (2026): o dono do app precisa de Premium; a busca devolve no máximo 10 resultados; o login vale 6 meses.
const TOKEN = 'https://accounts.spotify.com/api/token'
// Ler a biblioteca e tocar no PC pelo Nucleus (Web Playback SDK: streaming + e-mail/perfil + controlar o player).
export const ESCOPO_SPOTIFY = 'user-library-read streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative'
/** A conexão tem as permissões da fase 12 (playlists)? Senão, pede para conectar de novo. */
export const temPlaylists = (escopo: string | undefined) => (escopo ?? '').split(' ').includes('playlist-read-private')
export const podeTocar = (escopo: string | undefined) => (escopo ?? '').split(' ').includes('streaming')
export const temSpotify = () => Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET)
const basico = () => `Basic ${Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64')}`

async function token(corpo: Record<string, string>) {
  if (!temSpotify()) throw new Error('Faltam SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET no servidor. Veja TESTES.md, "Antes de testar".')
  const r = await fetch(TOKEN, { method: 'POST', headers: { Authorization: basico(), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(corpo) })
  const j = await r.json()
  if (!r.ok) throw Object.assign(new Error(j.error === 'invalid_grant' ? 'O acesso ao Spotify venceu (vale 6 meses). Conecte de novo.' : `Spotify recusou o acesso (${j.error ?? r.status}).`), { codigo: j.error })
  return j as { access_token: string; refresh_token?: string; scope?: string; expires_in?: number }
}
export const urlSpotify = (redirect: string, state: string) => `https://accounts.spotify.com/authorize?${new URLSearchParams({ client_id: process.env.SPOTIFY_CLIENT_ID!, response_type: 'code', redirect_uri: redirect, scope: ESCOPO_SPOTIFY, state, show_dialog: 'true' })}`
export const trocarCodigoSpotify = (code: string, redirect: string) => token({ grant_type: 'authorization_code', code, redirect_uri: redirect })
export const acessoDoUsuario = async (refresh: string) => (await token({ grant_type: 'refresh_token', refresh_token: refresh })).access_token
/** Acesso completo (com escopo e o refresh novo, se o Spotify trocar) para o player do navegador. */
export const renovarSpotify = (refresh: string) => token({ grant_type: 'refresh_token', refresh_token: refresh })
const acessoDoApp = async () => (await token({ grant_type: 'client_credentials' })).access_token

async function get<T>(acesso: string, caminho: string, params: Record<string, string> = {}): Promise<T> {
  const r = await fetch(`https://api.spotify.com/v1${caminho}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${acesso}` }, cache: 'no-store' })
  if (r.status === 429) throw new Error('O Spotify pediu para esperar; tente de novo em instantes.')
  if (!r.ok) throw new Error(`Spotify respondeu ${r.status}.`)
  return r.json() as Promise<T>
}

export type AlbumSp = { spotify_id: string; titulo: string; artista: string; ano: number | null; capa: string | null; link: string }
export type FaixaSp = { spotify_id: string; titulo: string; artista: string; capa: string | null; link: string }
type Img = { url: string }[]
type AlbumBruto = { id: string; name: string; release_date?: string; artists?: { name: string }[]; images?: Img; external_urls?: { spotify?: string } }
const album = (a: AlbumBruto): AlbumSp => ({ spotify_id: a.id, titulo: a.name, artista: (a.artists ?? []).map(x => x.name).join(', '), ano: Number(a.release_date?.slice(0, 4)) || null, capa: a.images?.[1]?.url ?? a.images?.[0]?.url ?? null, link: a.external_urls?.spotify ?? `https://open.spotify.com/album/${a.id}` })

/** Busca sem login (credenciais do app). Máximo de 10 por tipo. */
export async function buscarMusica(q: string) {
  const j = await get<{ albums?: { items: AlbumBruto[] }; tracks?: { items: { id: string; name: string; artists?: { name: string }[]; album?: AlbumBruto; external_urls?: { spotify?: string } }[] } }>(await acessoDoApp(), '/search', { q, type: 'album,track', limit: '10' })
  return {
    albuns: (j.albums?.items ?? []).map(album),
    faixas: (j.tracks?.items ?? []).map((t): FaixaSp => ({ spotify_id: t.id, titulo: t.name, artista: (t.artists ?? []).map(x => x.name).join(', '), capa: t.album?.images?.[1]?.url ?? t.album?.images?.[0]?.url ?? null, link: t.external_urls?.spotify ?? `https://open.spotify.com/track/${t.id}` })),
  }
}

/** Álbuns salvos na biblioteca do usuário (precisa da conexão). */
export async function albunsSalvos(refresh: string): Promise<AlbumSp[]> {
  const acesso = await acessoDoUsuario(refresh), saida: AlbumSp[] = []
  for (let de = 0; de < 500; de += 50) {
    const j = await get<{ items: { album: AlbumBruto }[]; next: string | null }>(acesso, '/me/albums', { limit: '50', offset: String(de) })
    saida.push(...j.items.map(i => album(i.album)))
    if (!j.next) break
  }
  return saida
}

/** Busca da página Música (fase 12): por tipo e com páginas (offset), sem login. O modo de desenvolvimento devolve até 10 por tipo e página. */
export async function buscarSp(q: string, tipos: ItemSp['tipo'][], offset: number) {
  const tipo = tipos.join(',')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const j = await get<Record<string, { items: any[]; next: string | null } | undefined>>(await acessoDoApp(), '/search', { q, type: tipo, limit: '10', offset: String(offset), market: 'BR' })
  const lista = (k: string) => (j[k]?.items ?? []).map(itemSp).filter((x): x is ItemSp => Boolean(x))
  return { albuns: lista('albums'), faixas: lista('tracks'), artistas: lista('artists'), playlists: lista('playlists'), mais: Object.values(j).some(v => Boolean(v?.next)) }
}

/** Pedido cru ao Spotify com o acesso do app (sugestões: lançamentos e busca). */
export const spotifyApp = async <T,>(caminho: string, params: Record<string, string> = {}) => get<T>(await acessoDoApp(), caminho, params)
