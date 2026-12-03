import { supabaseServidor } from '@/lib/supabase/server'
import { montarBackup, nomeArquivo } from '@/lib/backup'

export async function GET() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return new Response('Entre primeiro.', { status: 401 })
  const backup = await montarBackup(supabase, data.claims.sub)
  return new Response(JSON.stringify(backup, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${nomeArquivo()}"`, 'Cache-Control': 'no-store' },
  })
}
