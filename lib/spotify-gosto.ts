// O que o Descobrir da Música lê do Spotify. Só no servidor.
// - catalogo(): busca pública, igual para todos, guardada por 12 h (o modo de desenvolvimento limita os pedidos).
// - doUsuario(): o que a pessoa ouve (mais ouvidos, última música), com o acesso dela, guardado por 15 min e separado por pessoa.
import { unstable_cache } from 'next/cache'
import { supabaseAdmin } from './supabase/server'
import { renovarSpotify, spotifyApp, veGosto } from './spotify'
import { normal } from './cultura'

let abertas = 0
const espera: (() => void)[] = []
/** No máximo 6 pedidos ao mesmo tempo: as fileiras carregam juntas. */
async function naFila<T>(f: () => Promise<T>): Promise<T> {
  if (abertas >= 6) await new Promise<void>(r => espera.push(r)); else abertas++
  try { return await f() } finally { const p = espera.shift(); if (p) p(); else abertas-- }
}
const guardado = unstable_cache(async (caminho: string, q: string) => spotifyApp<unknown>(caminho, Object.fromEntries(new URLSearchParams(q))), ['spotify-catalogo-1'], { revalidate: 43200 })
export const catalogo = <T,>(caminho: string, params: Record<string, string>) => naFila(() => guardado(caminho, new URLSearchParams(params).toString())) as Promise<T>

export type AlbumBruto = { id: string; uri: string; type: string; name: string; album_type?: string; release_date?: string; total_tracks?: number; artists?: { id: string; name: string }[]; images?: { url: string }[]; external_urls?: { spotify?: string } }
/** Discos de um artista (é preciso que o nome bata), opcionalmente só de alguns anos. */
export async function discosDe(artista: string, anos = ''): Promise<AlbumBruto[]> {
  const j = await catalogo<{ albums?: { items?: (AlbumBruto | null)[] } }>('/search', { q: `artist:"${artista.replace(/"/g, '')}"${anos ? ` year:${anos}` : ''}`, type: 'album', limit: '10', market: 'BR' }).catch(() => null)
  const a = normal(artista)
  return (j?.albums?.items ?? []).filter((x): x is AlbumBruto => Boolean(x?.id) && (x!.artists ?? []).some(y => normal(y.name) === a))
}

const acessos = new Map<string, { p: Promise<{ t: string; gosto: boolean } | null>; ate: number }>()
function acesso(userId: string) {
  const c = acessos.get(userId)
  if (c && c.ate > Date.now()) return c.p
  const p = (async () => {
    const admin = supabaseAdmin()
    const { data } = await admin.from('integracoes').select('spotify_refresh_token').eq('user_id', userId).maybeSingle()
    if (!data?.spotify_refresh_token) return null
    const j = await renovarSpotify(data.spotify_refresh_token)
    if (j.refresh_token && j.refresh_token !== data.spotify_refresh_token) await admin.from('integracoes').update({ spotify_refresh_token: j.refresh_token }).eq('user_id', userId)
    return { t: j.access_token, gosto: veGosto(j.scope) }
  })()
  // Sem a permissão, guarda por pouco tempo: ao conectar de novo, já vale.
  const item = { p, ate: Date.now() + 40 * 60_000 }
  acessos.set(userId, item)
  p.then(x => { if (!x?.gosto) item.ate = Date.now() + 5000 }, () => acessos.delete(userId))
  return p
}
const lidos = new Map<string, { v: unknown; ate: number }>()
/** Pedido com o acesso da pessoa. null: sem conexão, sem a permissão de ver o que ela ouve, ou o Spotify não respondeu. */
export async function doUsuario<T>(userId: string, caminho: string): Promise<T | null> {
  const k = `${userId}|${caminho}`, c = lidos.get(k)
  if (c && c.ate > Date.now()) return c.v as T
  try {
    const a = await acesso(userId)
    if (!a?.gosto) return null
    const r = await naFila(() => fetch(`https://api.spotify.com/v1${caminho}`, { headers: { Authorization: `Bearer ${a.t}` }, cache: 'no-store', signal: AbortSignal.timeout(10_000) }))
    if (!r.ok) return null
    const v = await r.json() as T
    if (lidos.size > 200) lidos.clear()
    lidos.set(k, { v, ate: Date.now() + (caminho.includes('recently') ? 60_000 : 15 * 60_000) })
    return v
  } catch { return null }
}
