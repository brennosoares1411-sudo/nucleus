// Sala de teclado · prévia de 30 s da música (catálogo público do Deezer), para tirar a melodia no aparelho com o
// Basic Pitch. O servidor só repassa o áudio público; vai ao Deezer o título e o artista.
import { usuario } from '@/lib/mundo-banco'

export const maxDuration = 30

export async function GET(req: Request) {
  try { await usuario() } catch { return new Response('Entre no Nucleus.', { status: 401 }) }
  const u = new URL(req.url), titulo = (u.searchParams.get('titulo') ?? '').slice(0, 120), artista = (u.searchParams.get('artista') ?? '').slice(0, 120)
  if (!titulo) return new Response('Sem título.', { status: 400 })
  const q = artista ? `artist:"${artista}" track:"${titulo}"` : titulo
  try {
    const r = await fetch(`https://api.deezer.com/search?limit=5&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(6000) })
    const j = await r.json() as { data?: { preview?: string }[] }
    const previa = j.data?.find(x => typeof x.preview === 'string' && x.preview.startsWith('https://'))?.preview
    if (!previa) return new Response('Sem prévia desta música.', { status: 404 })
    const a = await fetch(previa, { signal: AbortSignal.timeout(10000) })
    if (!a.ok || !a.body) return new Response('Sem prévia desta música.', { status: 404 })
    return new Response(a.body, { headers: { 'Content-Type': a.headers.get('content-type') ?? 'audio/mpeg', 'Cache-Control': 'private, max-age=3600' } })
  } catch { return new Response('Não deu para buscar a prévia agora.', { status: 502 }) }
}
