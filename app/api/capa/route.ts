import { supabaseServidor } from '@/lib/supabase/server'
import { capaPermitida } from '@/lib/estante'

// Capa de livro ou pôster (Open Library, Google Books, TMDB) servida pela mesma origem, para o navegador ler a cor da lombada.
// Só para quem está logado (menos as capas do YouTube, que a página de Trocas abre sem conta), só hosts de capa, só imagem e até 3 MB.
export async function GET(req: Request) {
  const u = new URL(req.url).searchParams.get('u') ?? ''
  if (!capaPermitida(u)) return new Response(null, { status: 404 })
  if (new URL(u).hostname !== 'i.ytimg.com') {
    const supabase = await supabaseServidor()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return new Response(null, { status: 401 })
  }
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(8000), next: { revalidate: 2592000 } })
    const tipo = r.headers.get('content-type') ?? ''
    if (!r.ok || !tipo.startsWith('image/')) return new Response(null, { status: 404 })
    const corpo = await r.arrayBuffer()
    if (corpo.byteLength > 3_000_000) return new Response(null, { status: 413 })
    return new Response(corpo, { headers: { 'Content-Type': tipo, 'Cache-Control': 'private, max-age=2592000, immutable' } })
  } catch { return new Response(null, { status: 504 }) }
}
