// Envio de notificações (Web Push). Chaves VAPID só nas variáveis do servidor.
import webpush from 'web-push'
import { supabaseAdmin } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'

let configurado = false
function configurar() {
  if (configurado) return
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://nucleus.localhost'
  webpush.setVapidDetails(site, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)
  configurado = true
}

/**
 * O iPhone mostra o ícone do app em todos os avisos e não tem imagem nem botões. O que diferencia um aviso é o texto:
 * o título começa com o emoji da área (ver EMOJI), traz o fato principal; o corpo, o detalhe (aceita quebra de linha).
 * urgente: o iPhone entrega na hora mesmo com pouca bateria (compromissos e tarefas). validade: segundos até o aviso perder o sentido.
 * badge: o número no ícone do app; sem ele, o envio conta as pendências (contarPendencias).
 */
export type Aviso = { titulo: string; corpo: string; url: string; tag?: string; urgente?: boolean; validade?: number; badge?: number }

export const EMOJI = { agenda: '🗓', tarefa: '✅', manha: '☀️', chuva: '🌧', financas: '💳', gasto: '💸', casa: '🏠', aniversario: '🎂', serie: '📺', wishlist: '🏷️', musica: '🎵', estudos: '📚', aviso: '🔔' } as const

/** Tarefas para hoje ou atrasadas + transações para revisar: o que pede uma ação sua. Vai como número no ícone do app. */
export async function contarPendencias(userId: string, hoje: string) {
  const admin = supabaseAdmin()
  const [{ count: tarefas }, { count: revisar }] = await Promise.all([
    admin.from('tarefas').select('id', { count: 'exact', head: true }).eq('user_id', userId).is('concluida_em', null).lte('data', hoje),
    admin.from('transacoes').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('revisar', true),
  ])
  return (tarefas ?? 0) + (revisar ?? 0)
}

/** Manda para todos os aparelhos inscritos do usuário; apaga inscrições que o navegador já descartou. */
export async function enviarAviso(userId: string, aviso: Aviso) {
  const { data: inscricoes } = await supabaseAdmin().from('push_inscricoes').select('endpoint, p256dh, auth').eq('user_id', userId)
  if (!inscricoes?.length) return 0
  const badge = aviso.badge ?? await contarPendencias(userId, hojeSP().data).catch(() => undefined)
  return enviarPara('push_inscricoes', inscricoes, { ...aviso, badge }, aviso.validade ?? 600)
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
      await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, JSON.stringify(aviso), { TTL: Math.max(60, Math.round(ttl)), urgency: aviso.urgente ? 'high' : 'normal' })
      enviados++
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await supabaseAdmin().from(tabela).delete().eq('endpoint', i.endpoint)
    }
  }
  return enviados
}
