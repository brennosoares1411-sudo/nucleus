import { supabaseAdmin } from '@/lib/supabase/server'
import { donoDaChave } from '@/lib/atalho'
import { hojeSP } from '@/lib/linguagem'
import { OFFSET } from '@/lib/agenda'

// Widget do iPhone (app Scriptable, com a chave de Ajustes): devolve o resumo do dia em JSON pequeno.
export async function GET(req: Request) {
  const dono = await donoDaChave(req)
  if ('erro' in dono) return dono.erro
  const admin = supabaseAdmin(), { data: hoje } = hojeSP()
  const [{ data: ligadas }, { data: tarefas }, { data: agua }] = await Promise.all([
    admin.from('agendas').select('google_id').eq('user_id', dono.userId).eq('ligada', true),
    admin.from('tarefas').select('titulo, hora').eq('user_id', dono.userId).is('concluida_em', null).eq('data', hoje).order('hora', { nullsFirst: false }).limit(20),
    admin.from('agua').select('ml').eq('user_id', dono.userId).eq('dia', hoje).maybeSingle(),
  ])
  const { data: ev } = await admin.from('eventos').select('titulo, inicio, minha_resposta').eq('user_id', dono.userId).in('agenda_id', (ligadas ?? []).map(a => a.google_id))
    .gte('inicio', new Date().toISOString()).lt('inicio', `${hoje}T23:59:59${OFFSET}`).order('inicio').limit(10)
  const hora = (i: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(Date.parse(i))
  return Response.json({
    data: hoje,
    compromissos: (ev ?? []).filter(e => e.minha_resposta !== 'declined').slice(0, 4).map(e => ({ hora: hora(e.inicio), titulo: e.titulo })),
    tarefas: { total: tarefas?.length ?? 0, primeiras: (tarefas ?? []).slice(0, 3).map(t => t.titulo) },
    agua_ml: agua?.ml ?? 0,
  }, { headers: { 'Cache-Control': 'no-store' } })
}
