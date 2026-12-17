'use server'
import { supabaseServidor } from '@/lib/supabase/server'
import { EMOJI, contarPendencias, enviarAviso } from '@/lib/avisos'
import { hojeSP } from '@/lib/linguagem'

type Inscricao = { endpoint?: string; keys?: { p256dh?: string; auth?: string } }

export async function salvarInscricao(s: Inscricao, aparelho: string) {
  const supabase = await supabaseServidor()
  if (!s.endpoint || !s.keys?.p256dh || !s.keys.auth) return { erro: 'Inscrição inválida.' }
  const { error } = await supabase.from('push_inscricoes').upsert({ endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, aparelho })
  return error ? { erro: error.message } : {}
}

export async function apagarInscricao(endpoint: string) {
  const supabase = await supabaseServidor()
  await supabase.from('push_inscricoes').delete().eq('endpoint', endpoint)
  return {}
}

export async function avisoDeTeste() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return { erro: 'Entre de novo.' }
  const n = await enviarAviso(data.claims.sub, { titulo: `${EMOJI.aviso} Notificações ligadas`, corpo: 'Este aparelho vai receber os avisos do Nucleus.\nO número no ícone mostra o que está pendente.', url: '/', tag: 'teste' })
  return n ? {} : { erro: 'Nenhum aparelho recebeu. Ative as notificações primeiro.' }
}

/** Número de pendências para o ícone do app (o mesmo que vai nos avisos). */
export async function pendenciasAgora() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) return 0
  return contarPendencias(data.claims.sub, hojeSP().data).catch(() => 0)
}
