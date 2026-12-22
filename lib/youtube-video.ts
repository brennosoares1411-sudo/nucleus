// YouTube · confere no oEmbed público que o vídeo existe (a IA às vezes inventa endereços). Só no servidor.
export type Video = { id: string; titulo: string; canal: string | null }
export async function videoReal(id: string): Promise<Video | null> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`, { signal: AbortSignal.timeout(5000) })
    if (!r.ok) return null
    const j = await r.json() as { title?: string; author_name?: string }
    return { id, titulo: String(j.title || 'Vídeo').slice(0, 200), canal: j.author_name ? String(j.author_name).slice(0, 120) : null }
  } catch { return null }
}
