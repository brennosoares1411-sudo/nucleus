// Estúdio · peças de servidor para o áudio no Drive: o token do usuário e a pasta "Nucleus Estúdio".
import { supabaseAdmin } from '@/lib/supabase/server'
import { acessoDoUsuario, pastaEstudio } from '@/lib/drive'
import { ESCOPO_DRIVE } from '@/lib/google'
import type { usuario } from '@/lib/mundo-banco'

type Banco = Awaited<ReturnType<typeof usuario>>['supabase'] | ReturnType<typeof supabaseAdmin>
export const SEM_DRIVE = 'Conecte o Google Drive em Ajustes para guardar o áudio das fitas.'

export async function acessoGoogle(userId: string) {
  const { data } = await supabaseAdmin().from('integracoes').select('google_refresh_token, google_escopos').eq('user_id', userId).maybeSingle()
  if (!data?.google_refresh_token || !String(data.google_escopos ?? '').includes(ESCOPO_DRIVE)) throw new Error(SEM_DRIVE)
  return acessoDoUsuario(userId, data.google_refresh_token)
}

/** A pasta do Estúdio do usuário; guarda o id em preferencias.estudio.pasta quando muda. */
export async function pastaDoUsuario(supabase: Banco, userId: string, acesso: string) {
  const atual = ((await supabase.from('preferencias').select('estudio').eq('user_id', userId).maybeSingle()).data?.estudio ?? {}) as Record<string, unknown>
  const guardada = typeof atual.pasta === 'string' ? atual.pasta : null
  const pasta = await pastaEstudio(acesso, guardada)
  if (pasta !== guardada) await supabase.from('preferencias').upsert({ user_id: userId, estudio: { ...atual, pasta } })
  return pasta
}
