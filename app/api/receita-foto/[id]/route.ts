import { supabaseServidor } from '@/lib/supabase/server'

// Foto da receita fora da listagem: guardada como data URL (foto do aparelho) ou link (veio do site). ?v= muda quando a receita muda.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await supabaseServidor()
  const { data } = await supabase.from('receitas').select('foto').eq('id', id).maybeSingle()
  const f = data?.foto
  if (f && /^https:\/\//.test(f)) return Response.redirect(f, 302)
  const m = f?.match(/^data:(image\/[\w+.-]+);base64,(.+)$/)
  if (!m) return new Response(null, { status: 404 })
  return new Response(Buffer.from(m[2], 'base64'), { headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=604800, immutable' } })
}
