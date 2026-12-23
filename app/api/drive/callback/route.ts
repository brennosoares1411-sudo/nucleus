import { NextResponse, type NextRequest } from 'next/server'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { trocarCodigo } from '@/lib/google'
import { backupNoDrive } from '@/lib/backup'
import { sincronizarAgenda } from '@/lib/agenda-google'

// Volta do Google (Drive e Agenda usam o mesmo endereço, já cadastrado no Google Cloud).
export async function GET(req: NextRequest) {
  const [state, para] = (req.cookies.get('drive_state')?.value ?? '').split(':')
  const volta = (r: string) => {
    const res = NextResponse.redirect(new URL(para === 'agenda' ? `/?google=${r}` : para === 'gmail' ? `/ajustes?gmail=${r}` : para === 'curriculo' ? `/curriculo?aba=certificados&google=${r}` : `/ajustes?drive=${r}`, req.url))
    res.cookies.delete('drive_state')
    return res
  }
  const p = req.nextUrl.searchParams
  if (!p.get('code') || !state || p.get('state') !== state) return volta('erro')

  const { data } = await (await supabaseServidor()).auth.getClaims()
  if (!data?.claims) return volta('erro')
  const userId = data.claims.sub
  try {
    const { refreshToken, escopos } = await trocarCodigo(p.get('code')!, `${req.nextUrl.origin}/api/drive/callback`)
    const admin = supabaseAdmin()
    const { data: antes } = await admin.from('integracoes').select('ultimo_backup').eq('user_id', userId).maybeSingle()
    const { error } = await admin.from('integracoes').upsert({ user_id: userId, google_refresh_token: refreshToken, google_escopos: escopos, ultimo_erro: null })
    if (error) throw error
    if (!antes?.ultimo_backup) await backupNoDrive(userId) // primeira cópia já na conexão
    if (para === 'agenda') await sincronizarAgenda(userId)
    return volta('ok')
  } catch {
    return volta('erro')
  }
}
