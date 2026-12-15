// Links do YouTube e do YouTube Music → id do vídeo (11 caracteres). Capa e link de abrir saem do id.
const ID = /^[A-Za-z0-9_-]{11}$/

export function idDoYoutube(texto: string): string | null {
  const s = texto.trim()
  if (ID.test(s)) return s
  let u: URL
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`) } catch { return null }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '')
  let id: string | null = null
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/)?.[1] ?? null
  return id && ID.test(id) ? id : null
}

/** Link colado junto com texto ("olha essa: https://…"): procura o primeiro link do YouTube. */
export function idNoTexto(texto: string): string | null {
  return idDoYoutube(texto) ?? (texto.match(/(?:https?:\/\/)?[\w.-]*(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\/\S+/gi) ?? []).map(idDoYoutube).find(Boolean) ?? null
}

export const capaYoutube = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
export const linkYtMusic = (id: string) => `https://music.youtube.com/watch?v=${id}`
export const embedYoutube = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`

/** O oEmbed do YouTube devolve o título e o canal. No YouTube Music o canal é "Artista - Topic"; em clipes, "ArtistaVEVO" e o título "Artista - Música". */
export function lerTituloArtista(titulo: string, canal: string): { titulo: string; artista: string } {
  let artista = canal.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/, '').trim()
  let t = titulo.trim()
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  if (m && (!/-\s*Topic$/i.test(canal))) { artista = m[1].trim(); t = m[2].trim() }
  t = t.replace(/\s*[([](official|clipe|video|vídeo|lyric|audio|áudio|visualizer|music video)[^)\]]*[)\]]/gi, '').trim()
  return { titulo: t || titulo, artista }
}
