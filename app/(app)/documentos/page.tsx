import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import type { Doc } from '@/lib/documentos'
import { TelaDocumentos } from './tela'

export default async function Documentos({ searchParams }: { searchParams: Promise<{ d?: string; novo?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data: auth } = await supabase.auth.getClaims()
  const [docs, { data: integ }] = await Promise.all([
    supabase.from('documentos').select('*').order('criado_em'),
    supabaseAdmin().from('integracoes').select('google_refresh_token').eq('user_id', auth!.claims.sub).maybeSingle(),
  ])
  const aba = ['carteira', 'fichario', 'venc'].includes(q.aba ?? '') ? q.aba as 'venc' : 'carteira'
  return <TelaDocumentos key={`${q.d ?? ''}${q.novo ?? ''}`} hoje={hojeSP().data} abrir={q.d ?? null} novo={Boolean(q.novo)} abaInicial={aba} docs={(docs.data ?? []) as Doc[]} drive={Boolean(integ?.google_refresh_token)} />
}
