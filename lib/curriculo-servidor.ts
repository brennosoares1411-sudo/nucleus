// Currículo · peças de servidor: o acesso de leitura ao Drive.
import { supabaseAdmin } from '@/lib/supabase/server'
import { acessoDoUsuario } from '@/lib/drive'
import { ESCOPO_DRIVE_LER } from '@/lib/google'

export async function integracaoLeitura(userId: string) {
  const { data } = await supabaseAdmin().from('integracoes').select('google_refresh_token, google_escopos').eq('user_id', userId).maybeSingle()
  return data?.google_refresh_token && String(data.google_escopos ?? '').split(' ').includes(ESCOPO_DRIVE_LER) ? data.google_refresh_token as string : null
}
export async function acessoLeitura(userId: string) {
  const token = await integracaoLeitura(userId)
  if (!token) throw new Error('Autorize a leitura do Drive para o Currículo ver a pasta de certificados.')
  return acessoDoUsuario(userId, token)
}
