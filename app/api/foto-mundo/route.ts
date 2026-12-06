import { supabaseServidor } from '@/lib/supabase/server'

// Foto de pessoa, visita ou item (bucket privado; o RLS do Storage só deixa o dono ler). O caminho muda quando a foto muda.
export async function GET(req: Request) {
  const caminho = new URL(req.url).searchParams.get('c') ?? ''
  if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(caminho)) return new Response(null, { status: 404 })
  const supabase = await supabaseServidor()
  const { data } = await supabase.storage.from('mundo').download(caminho)
  if (!data) return new Response(null, { status: 404 })
  return new Response(data, { headers: { 'Content-Type': data.type || 'image/jpeg', 'Cache-Control': 'private, max-age=2592000, immutable' } })
}
