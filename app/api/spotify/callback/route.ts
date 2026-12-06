import { NextResponse, type NextRequest } from 'next/server'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { trocarCodigoSpotify } from '@/lib/spotify'

export async function GET(req: NextRequest) {
  const state = req.cookies.get('spotify_state')?.value
  const volta = (r: string) => { const res = NextResponse.redirect(new URL(`/musica?spotify=${r}`, req.url)); res.cookies.delete('spotify_state'); return res }
  const p = req.nextUrl.searchParams
  if (!p.get('code') || !state || p.get('state') !== state) return volta('erro')
  const { data } = await (await supabaseServidor()).auth.getClaims()
  if (!data?.claims) return volta('erro')
  try {
    const j = await trocarCodigoSpotify(p.get('code')!, `${req.nextUrl.origin}/api/spotify/callback`)
    if (!j.refresh_token) throw new Error('sem refresh token')
    const { error } = await supabaseAdmin().from('integracoes').upsert({ user_id: data.claims.sub, spotify_refresh_token: j.refresh_token, spotify_em: new Date().toISOString() })
    if (error) throw error
    return volta('ok')
  } catch { return volta('erro') }
}
