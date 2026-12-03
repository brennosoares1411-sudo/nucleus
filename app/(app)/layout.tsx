import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { Casco } from './casco'

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect('/entrar')
  const meta = (data.claims.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string }
  const nome = (meta.full_name ?? meta.name ?? data.claims.email ?? 'Você').split(' ')[0]
  const recolhida = (await cookies()).get('menu')?.value === 'recolhido'
  return <Casco usuario={{ nome, foto: meta.avatar_url }} recolhidaInicial={recolhida}>{children}</Casco>
}
