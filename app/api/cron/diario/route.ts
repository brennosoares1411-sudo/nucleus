import { supabaseAdmin } from '@/lib/supabase/server'
import { backupNoDrive, fotosNoDrive } from '@/lib/backup'
import { lancarRecargas } from '@/lib/financas-alertas'
import { hojeSP } from '@/lib/linguagem'

// Roda 1x por dia (vercel.json). Mantém o Supabase ativo e faz o backup semanal no Drive.
// As próximas fases penduram aqui as tarefas diárias delas (preços, avisos).
const SEIS_DIAS_E_MEIO = 6.5 * 24 * 3600 * 1000

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new Response('Não autorizado', { status: 401 })

  const { data, error } = await supabaseAdmin().from('integracoes').select('user_id, ultimo_backup').not('google_refresh_token', 'is', null)
  if (error) return Response.json({ ok: false, erro: error.message }, { status: 500 })

  const resultado: Record<string, string> = {}
  for (const i of data) {
    if (i.ultimo_backup && Date.now() - new Date(i.ultimo_backup).getTime() < SEIS_DIAS_E_MEIO) { resultado[i.user_id] = 'em dia'; continue }
    try { await backupNoDrive(i.user_id); resultado[i.user_id] = 'feito' } catch (e) { resultado[i.user_id] = (e as Error).message }
  }
  // Fotos do Guarda-roupa para o Drive, 40 por dia (as que faltam vão nos dias seguintes).
  for (const i of data) await fotosNoDrive(i.user_id).then(n => { if (n) resultado[`fotos:${i.user_id}`] = `${n} enviadas` }).catch(e => { resultado[`fotos:${i.user_id}`] = (e as Error).message })
  // Recargas do mês (VR: +360 no dia 1). Roda todo dia: se um dia falhar, o seguinte lança.
  const { data: comRecarga } = await supabaseAdmin().from('contas').select('user_id').not('recarga', 'is', null)
  for (const u of new Set((comRecarga ?? []).map(c => c.user_id))) await lancarRecargas(supabaseAdmin(), u, hojeSP().data).catch(e => { resultado[`recarga:${u}`] = (e as Error).message })
  return Response.json({ ok: true, backup: resultado })
}
