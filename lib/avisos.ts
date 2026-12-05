// Envio de notificações (Web Push). Chaves VAPID só nas variáveis do servidor.
import webpush from 'web-push'
import { supabaseAdmin } from '@/lib/supabase/server'

let configurado = false
function configurar() {
  if (configurado) return
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://nucleus.localhost'
  webpush.setVapidDetails(site, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)
  configurado = true
}

export type Aviso = { titulo: string; corpo: string; url: string; tag?: string }

/** Manda para todos os aparelhos inscritos do usuário; apaga inscrições que o navegador já descartou. */
export async function enviarAviso(userId: string, aviso: Aviso) {
  configurar()
  const admin = supabaseAdmin()
  const { data: inscricoes } = await admin.from('push_inscricoes').select('endpoint, p256dh, auth').eq('user_id', userId)
  let enviados = 0
  for (const i of inscricoes ?? []) {
    try {
      await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify(aviso), { TTL: 600 })
      enviados++
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await admin.from('push_inscricoes').delete().eq('endpoint', i.endpoint)
    }
  }
  return enviados
}
