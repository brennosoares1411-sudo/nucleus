// Itens do Spotify no formato do Nucleus (usado no servidor e no navegador).
export type ItemSp = { uri: string; id: string; nome: string; sub: string; capa: string | null; tipo: 'album' | 'track' | 'playlist' | 'artist'; ano?: number | null; link: string; dur?: number; artista?: string }

type Img = { url: string }[] | undefined
const capaDe = (i: Img) => i?.[1]?.url ?? i?.[0]?.url ?? null
export const nomes = (a?: { name: string }[]) => (a ?? []).map(x => x.name).join(', ')

/** Converte qualquer item da Web API (álbum, faixa, playlist, artista) no formato do Nucleus. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function itemSp(x: any): ItemSp | null {
  if (!x?.uri || !x.id) return null
  const tipo = x.type as ItemSp['tipo']
  const link = x.external_urls?.spotify ?? `https://open.spotify.com/${tipo}/${x.id}`
  if (tipo === 'album') return { uri: x.uri, id: x.id, nome: x.name, sub: nomes(x.artists), artista: nomes(x.artists), capa: capaDe(x.images), tipo, ano: Number(x.release_date?.slice(0, 4)) || null, link }
  if (tipo === 'track') return { uri: x.uri, id: x.id, nome: x.name, sub: `${nomes(x.artists)}${x.album?.name ? ` · ${x.album.name}` : ''}`, artista: nomes(x.artists), capa: capaDe(x.album?.images), tipo, link, dur: x.duration_ms }
  if (tipo === 'playlist') return { uri: x.uri, id: x.id, nome: x.name, sub: `${x.tracks?.total ?? x.items?.total ?? '?'} músicas${x.owner?.display_name ? ` · ${x.owner.display_name}` : ''}`, capa: capaDe(x.images), tipo, link }
  if (tipo === 'artist') return { uri: x.uri, id: x.id, nome: x.name, sub: x.genres?.length ? x.genres.slice(0, 2).join(', ') : 'Artista', capa: capaDe(x.images), tipo, link }
  return null
}
