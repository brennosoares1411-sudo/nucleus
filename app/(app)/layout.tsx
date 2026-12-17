import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { carregarBase } from '@/lib/agenda'
import { hojeSP } from '@/lib/linguagem'
import { Casco } from './casco'

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect('/entrar')
  const meta = (data.claims.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string }
  const nome = (meta.full_name ?? meta.name ?? data.claims.email ?? 'Você').split(' ')[0]
  const recolhida = (await cookies()).get('menu')?.value === 'recolhido'
  const [{ listas, agendas }, { data: integ }, { data: contas }, { data: categorias }, { data: comodos }, { data: ingresso }] = await Promise.all([
    carregarBase(supabase),
    supabaseAdmin().from('integracoes').select('google_escopos, spotify_refresh_token').eq('user_id', data.claims.sub).maybeSingle(),
    supabase.from('contas').select('*').eq('arquivada', false).order('criado_em'),
    supabase.from('categorias').select('id, nome, pai_id, grupo, icone, cor, fixa, ordem').order('ordem'),
    supabase.from('comodos').select('id, nome, x, y, w, h, icone').order('criado_em'),
    // Dia de evento: o ingresso fica à mão no topo do app (sem a migração 0029, vem vazio).
    supabase.from('bilheteria').select('id, titulo, hora, ingresso').eq('status', 'comprado').eq('data', hojeSP().data).order('hora').limit(1).maybeSingle(),
  ])
  const base = { listas, agendas, googleAgenda: Boolean(integ?.google_escopos?.includes('calendar.events')), spotify: Boolean(integ?.spotify_refresh_token), contas: contas ?? [], categorias: categorias ?? [], comodos: comodos ?? [],
    ingressoHoje: ingresso ? { id: ingresso.id as string, titulo: ingresso.titulo as string, hora: (ingresso.hora as string | null)?.slice(0, 5) ?? null, temIngresso: Boolean(ingresso.ingresso) } : null }
  return <Casco usuario={{ nome, foto: meta.avatar_url }} recolhidaInicial={recolhida} base={base}>{children}</Casco>
}
