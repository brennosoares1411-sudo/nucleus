// Deezer (API pública, sem chave): só nomes de artistas parecidos e datas de lançamento, que o Spotify deixou de informar. Os discos mostrados vêm do Spotify. Só no servidor.
export type AlbumDz = { id: number; title: string; release_date?: string; record_type?: string }
export type ArtistaDz = { id: number; name: string; picture_medium?: string }

/** Guardado por um dia: essas listas mudam devagar e o Deezer limita a 50 pedidos a cada 5 s. */
export async function deezer<T>(caminho: string): Promise<T | null> {
  try {
    const r = await fetch(`https://api.deezer.com${caminho}`, { signal: AbortSignal.timeout(8000), next: { revalidate: 86400 } })
    if (!r.ok) return null
    const j = await r.json() as T & { error?: unknown }
    return j.error ? null : j
  } catch { return null }
}
export async function artistaDz(nome: string): Promise<ArtistaDz | null> {
  const j = await deezer<{ data?: ArtistaDz[] }>(`/search/artist?q=${encodeURIComponent(nome)}&limit=5`)
  return j?.data?.find(a => a.name.localeCompare(nome, 'pt', { sensitivity: 'base' }) === 0) ?? j?.data?.[0] ?? null
}
export const parecidosDz = async (id: number, n = 10) => (await deezer<{ data?: ArtistaDz[] }>(`/artist/${id}/related?limit=${n}`))?.data ?? []
