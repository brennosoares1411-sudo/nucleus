import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { tokenDeAcesso } from '@/lib/google'

// Entrega o arquivo de um documento (do Drive) só para o dono: serve para abrir na tela e para compartilhar o arquivo de verdade.
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 })
  const supabase = await supabaseServidor()
  const { data: auth } = await supabase.auth.getClaims()
  const { data: doc } = await supabase.from('documentos').select('arquivo_id, arquivo_nome, nome').eq('id', id).maybeSingle()
  if (!auth?.claims || !doc?.arquivo_id) return new Response(null, { status: 404 })
  const { data: integ } = await supabaseAdmin().from('integracoes').select('google_refresh_token').eq('user_id', auth.claims.sub).maybeSingle()
  if (!integ?.google_refresh_token) return new Response('Drive desconectado.', { status: 409 })
  const acesso = await tokenDeAcesso(integ.google_refresh_token)
  const r = await fetch(`https://www.googleapis.com/drive/v3/files/${doc.arquivo_id}?alt=media`, { headers: { Authorization: `Bearer ${acesso}` } })
  if (!r.ok) return new Response('O arquivo não está mais no Drive.', { status: 404 })
  const nome = encodeURIComponent((doc.arquivo_nome ?? doc.nome).replace(/[^\w.\- ]/g, '_'))
  return new Response(r.body, { headers: { 'Content-Type': r.headers.get('content-type') ?? 'application/octet-stream', 'Content-Disposition': `inline; filename*=UTF-8''${nome}`, 'Cache-Control': 'private, no-store' } })
}
