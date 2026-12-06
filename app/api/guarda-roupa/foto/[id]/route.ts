import { supabaseServidor } from '@/lib/supabase/server'

// Foto da peça (bucket privado; o RLS do Storage só deixa o dono ler). ?v= é o nome do arquivo: muda quando a foto muda.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await supabaseServidor()
  const { data } = await supabase.from('pecas').select('foto').eq('id', id).maybeSingle()
  if (!data?.foto) return new Response(null, { status: 404 })
  const { data: arquivo } = await supabase.storage.from('guarda-roupa').download(data.foto)
  if (!arquivo) return new Response(null, { status: 404 })
  return new Response(arquivo, { headers: { 'Content-Type': arquivo.type || 'image/png', 'Cache-Control': 'private, max-age=2592000, immutable' } })
}
