import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { temSpotify } from '@/lib/spotify'
import { TelaMusica, type Album, type Faixa } from './tela'
import { CAMPOS_COMENTARIO, CAMPOS_REC, type Amigo, type Comentario } from '@/lib/trocas'
import type { RecDono } from './trocas-dono'

export default async function Musica({ searchParams }: { searchParams: Promise<{ a?: string; novo?: string; spotify?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data: auth } = await supabase.auth.getClaims()
  const [albuns, faixas, pessoas, { data: integ }, amigos, recs, comentarios] = await Promise.all([
    supabase.from('albuns').select('*').order('criado_em', { ascending: false }),
    supabase.from('faixas').select('*').order('criado_em', { ascending: false }),
    supabase.from('pessoas').select('id, nome').order('nome'),
    supabaseAdmin().from('integracoes').select('spotify_refresh_token, spotify_em').eq('user_id', auth!.claims.sub).maybeSingle(),
    supabase.from('musica_amigos').select('id, nome, token, ultimo_acesso').order('criado_em'),
    supabase.from('musica_recs').select(`${CAMPOS_REC}, amigo_id`).order('criado_em', { ascending: false }).limit(300),
    supabase.from('musica_rec_comentarios').select(CAMPOS_COMENTARIO).order('criado_em').limit(3000),
  ])
  const desde = integ?.spotify_em ? Math.floor((Date.now() - new Date(integ.spotify_em).getTime()) / 864e5) : null
  return <TelaMusica key={`${q.a ?? ''}${q.novo ?? ''}`} abrir={q.a ?? null} novo={Boolean(q.novo)} albuns={(albuns.data ?? []) as Album[]} faixas={(faixas.data ?? []) as Faixa[]} pessoas={pessoas.data ?? []}
    trocas={{ amigos: (amigos.data ?? []) as Amigo[], recs: (recs.data ?? []) as RecDono[], comentarios: (comentarios.data ?? []) as Comentario[] }} abaInicial={q.aba === 'trocas' ? 'trocas' : q.aba === 'busca' ? 'busca' : q.aba === 'sugestoes' ? 'sug' : 'sala'}
    spotify={{ chave: temSpotify(), conectado: Boolean(integ?.spotify_refresh_token), dias: desde, retorno: q.spotify ?? null }} />
}
