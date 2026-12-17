import { supabaseAdmin } from '@/lib/supabase/server'
import { backupNoDrive, fotosNoDrive } from '@/lib/backup'
import { lancarRecargas } from '@/lib/financas-alertas'
import { hojeSP } from '@/lib/linguagem'
import { conferirPrecos } from '@/lib/preco'
import { EMOJI, enviarAviso } from '@/lib/avisos'
import { atualizarEpisodios } from '@/lib/cultura-dados'
import { sincronizarHevy, temHevy } from '@/lib/hevy'
import { sincronizarPluggy, temPluggy } from '@/lib/pluggy-servidor'

// Roda 1x por dia (vercel.json). Mantém o Supabase ativo e faz o backup semanal no Drive.
// As próximas fases penduram aqui as tarefas diárias delas (preços, avisos).
export const maxDuration = 60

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
  // Wishlist: preço das lojas com link (melhor esforço) e aviso de queda.
  const { data: desejos } = await supabaseAdmin().from('desejos').select('user_id').eq('estado', 'quero')
  for (const u of new Set((desejos ?? []).map(d => d.user_id))) {
    try {
      const baratos = await conferirPrecos(supabaseAdmin(), u, hojeSP().data)
      const { data: pref } = await supabaseAdmin().from('preferencias').select('avisos').eq('user_id', u).maybeSingle()
      if (baratos.length && (pref?.avisos as Record<string, boolean> | null)?.wishlist !== false) {
        const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)
        await enviarAviso(u, { titulo: `${EMOJI.wishlist} ${baratos.length === 1 ? `${baratos[0].nome} baixou` : `${baratos.length} itens baixaram na Wishlist`}`, corpo: baratos.slice(0, 4).map(b => `${baratos.length === 1 ? '' : `${b.nome}: `}${brl(b.de)} → ${brl(b.para)}`).join('\n'), url: '/wishlist', tag: 'wishlist', validade: 24 * 3600 })
      }
    } catch (e) { resultado[`precos:${u}`] = (e as Error).message }
  }
  // Cultura: próximo episódio das séries (TMDB) e treinos novos do Hevy (só leitura).
  for (const i of data) {
    await atualizarEpisodios(supabaseAdmin(), i.user_id).catch(e => { resultado[`episodios:${i.user_id}`] = (e as Error).message })
    if (temHevy()) await sincronizarHevy(supabaseAdmin(), i.user_id).catch(e => { resultado[`hevy:${i.user_id}`] = (e as Error).message })
  }
  // Finanças: contas e transações do Meu Pluggy (ele mesmo atualiza os bancos a cada 24h).
  if (temPluggy()) {
    const { data: comPluggy } = await supabaseAdmin().from('integracoes').select('user_id').neq('pluggy_itens', '[]')
    for (const u of comPluggy ?? []) await sincronizarPluggy(supabaseAdmin(), u.user_id).then(n => { resultado[`pluggy:${u.user_id}`] = `${n} novas` }).catch(e => { resultado[`pluggy:${u.user_id}`] = (e as Error).message })
  }
  return Response.json({ ok: true, backup: resultado })
}
