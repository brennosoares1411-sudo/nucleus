// YouTube · confere no oEmbed público que o vídeo existe (a IA às vezes inventa endereços). Só no servidor.
export type Video = { id: string; titulo: string; canal: string | null }
/** Duração em segundos, pela página do vídeo; null se o YouTube não a mostrar ao servidor. */
export async function duracaoReal(id: string): Promise<number | null> {
  try {
    const h = await (await fetch(`https://www.youtube.com/watch?v=${id}`, { headers: { 'Accept-Language': 'pt-BR' }, signal: AbortSignal.timeout(5000) })).text()
    return Number(h.match(/"lengthSeconds":"(\d+)"/)?.[1]) || null
  } catch { return null }
}
export async function videoReal(id: string): Promise<Video | null> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) return null
    const j = await r.json() as { title?: string; author_name?: string }
    return { id, titulo: String(j.title || 'Vídeo').slice(0, 200), canal: j.author_name ? String(j.author_name).slice(0, 120) : null }
  } catch { return null }
}
