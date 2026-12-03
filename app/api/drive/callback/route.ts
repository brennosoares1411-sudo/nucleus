import { NextResponse, type NextRequest } from 'next/server'
import { supabaseAdmin, supabaseServidor } from '@/lib/supabase/server'
import { trocarCodigo } from '@/lib/drive'
import { backupNoDrive } from '@/lib/backup'

export async function GET(req: NextRequest) {
  const volta = (r: string) => {
    const res = NextResponse.redirect(new URL(`/ajustes?drive=${r}`, req.url))
    res.cookies.delete('drive_state')
    return res
  }
  const p = req.nextUrl.searchParams
  if (!p.get('code') || p.get('state') !== req.cookies.get('drive_state')?.value) return volta('erro')

  const { data } = await (await supabaseServidor()).auth.getClaims()
  if (!data?.claims) return volta('erro')
  try {
    const token = await trocarCodigo(p.get('code')!, `${req.nextUrl.origin}/api/drive/callback`)
    const { error } = await supabaseAdmin().from('integracoes').upsert({ user_id: data.claims.sub, google_refresh_token: token, ultimo_erro: null })
    if (error) throw error
    await backupNoDrive(data.claims.sub) // primeira cópia já na conexão
    return volta('ok')
  } catch {
    return volta('erro')
  }
}
