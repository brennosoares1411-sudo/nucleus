import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { temSpotify } from '@/lib/spotify'
import { TelaMusica, type Album, type Faixa } from './tela'

export default async function Musica({ searchParams }: { searchParams: Promise<{ a?: string; novo?: string; spotify?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data: auth } = await supabase.auth.getClaims()
  const [albuns, faixas, pessoas, { data: integ }] = await Promise.all([
    supabase.from('albuns').select('*').order('criado_em', { ascending: false }),
    supabase.from('faixas').select('*').order('criado_em', { ascending: false }),
    supabase.from('pessoas').select('id, nome').order('nome'),
    supabaseAdmin().from('integracoes').select('spotify_refresh_token, spotify_em').eq('user_id', auth!.claims.sub).maybeSingle(),
  ])
  const desde = integ?.spotify_em ? Math.floor((Date.now() - new Date(integ.spotify_em).getTime()) / 864e5) : null
  return <TelaMusica key={`${q.a ?? ''}${q.novo ?? ''}`} abrir={q.a ?? null} novo={Boolean(q.novo)} albuns={(albuns.data ?? []) as Album[]} faixas={(faixas.data ?? []) as Faixa[]} pessoas={pessoas.data ?? []}
    spotify={{ chave: temSpotify(), conectado: Boolean(integ?.spotify_refresh_token), dias: desde, retorno: q.spotify ?? null }} />
}
