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
  const { data: inscricoes } = await supabaseAdmin().from('push_inscricoes').select('endpoint, p256dh, auth').eq('user_id', userId)
  return enviarPara('push_inscricoes', inscricoes ?? [], aviso, 600)
}

/** Aparelhos da pessoa das Trocas de música (link secreto, sem conta). */
export async function enviarAvisoAmigo(amigoId: string, aviso: Aviso) {
  const { data: inscricoes } = await supabaseAdmin().from('musica_amigo_push').select('endpoint, p256dh, auth').eq('amigo_id', amigoId)
  return enviarPara('musica_amigo_push', inscricoes ?? [], aviso, 86400) // música pode chegar horas depois
}

type Inscricao = { endpoint: string; p256dh: string; auth: string }
async function enviarPara(tabela: 'push_inscricoes' | 'musica_amigo_push', inscricoes: Inscricao[], aviso: Aviso, ttl: number) {
  configurar()
  let enviados = 0
  for (const i of inscricoes) {
    try {
      await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify(aviso), { TTL: ttl })
      enviados++
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await supabaseAdmin().from(tabela).delete().eq('endpoint', i.endpoint)
    }
  }
  return enviados
}
