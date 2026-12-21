// Deezer (API pública, sem chave): mais tocadas no Brasil, artistas parecidos e datas de lançamento. Só no servidor.
export type AlbumDz = { id: number; title: string; link?: string; cover_medium?: string; cover_big?: string; release_date?: string; record_type?: string; artist?: ArtistaDz }
export type ArtistaDz = { id: number; name: string; link?: string; picture_medium?: string; nb_fan?: number }
export type FaixaDz = { id: number; title: string; link?: string; artist: ArtistaDz; album: AlbumDz }

/** Guardado por um dia: essas listas mudam devagar e o Deezer limita a 50 pedidos a cada 5 s. */
export async function deezer<T>(caminho: string): Promise<T | null> {
  try {
    const r = await fetch(`https://api.deezer.com${caminho}`, { signal: AbortSignal.timeout(8000), next: { revalidate: 86400 } })
    if (!r.ok) return null
    const j = await r.json() as T & { error?: unknown }
    return j.error ? null : j
  } catch { return null }
}
const igual = (a: string, b: string) => a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0
export async function artistaDz(nome: string): Promise<ArtistaDz | null> {
  const j = await deezer<{ data?: ArtistaDz[] }>(`/search/artist?q=${encodeURIComponent(nome)}&limit=5`)
  return j?.data?.find(a => igual(a.name, nome)) ?? j?.data?.[0] ?? null
}
export const parecidosDz = async (id: number, n = 10) => (await deezer<{ data?: ArtistaDz[] }>(`/artist/${id}/related?limit=${n}`))?.data ?? []
/** O disco da música mais ouvida do artista: um bom começo para quem não conhece. */
export async function discoDe(a: ArtistaDz): Promise<AlbumDz | null> {
  const f = (await deezer<{ data?: FaixaDz[] }>(`/artist/${a.id}/top?limit=1`))?.data?.[0]
  return f ? { ...f.album, artist: a } : null
}
export async function albumDz(titulo: string, artista: string): Promise<AlbumDz | null> {
  const j = await deezer<{ data?: AlbumDz[] }>(`/search/album?q=${encodeURIComponent(`${artista} ${titulo}`)}&limit=5`)
  return j?.data?.find(a => igual(a.title, titulo) && a.artist && igual(a.artist.name, artista)) ?? j?.data?.find(a => a.title.toLowerCase().startsWith(titulo.toLowerCase())) ?? null
}
/** "Top Brasil" do Deezer, a lista que eles mesmos atualizam. */
export const topBrasil = async () => (await deezer<{ data?: FaixaDz[] }>('/playlist/1111141961/tracks?limit=20'))?.data ?? []
