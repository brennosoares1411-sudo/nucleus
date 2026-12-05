'use server'
// Busca global (Ctrl K): registros dos módulos prontos. Pelo cliente do usuário (RLS).
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { mesFinanceiro } from '@/lib/financas'
import type { Tarefa } from '@/lib/agenda'

export type Achado =
  | { tipo: 'tarefa'; tarefa: Tarefa }
  | { tipo: 'evento'; titulo: string; data: string }
  | { tipo: 'transacao'; descricao: string; valor: number; data: string; mes: string }

export async function buscarRegistros(termo: string): Promise<Achado[]> {
  const t = termo.trim().slice(0, 60).replace(/[%_\,()]/g, ' ')
  if (t.length < 2) return []
  const supabase = await supabaseServidor()
  const [{ data: tarefas }, { data: eventos }, { data: transacoes }, { data: pref }] = await Promise.all([
    supabase.from('tarefas').select('*').ilike('titulo', `%${t}%`).order('concluida_em', { nullsFirst: true }).order('data', { ascending: false }).limit(5),
    supabase.from('eventos').select('titulo, inicio, dia_inicio').ilike('titulo', `%${t}%`).order('inicio', { ascending: false, nullsFirst: false }).limit(5),
    supabase.from('transacoes').select('descricao, valor, data').ilike('descricao', `%${t}%`).order('data', { ascending: false }).limit(5),
    supabase.from('preferencias').select('salarios').maybeSingle(),
  ])
  const salarios = (pref?.salarios ?? {}) as Record<string, string>
  return [
    ...(tarefas ?? []).map(x => ({ tipo: 'tarefa' as const, tarefa: x as Tarefa })),
    ...(eventos ?? []).map(e => ({ tipo: 'evento' as const, titulo: e.titulo, data: e.inicio ? hojeSP(new Date(e.inicio)).data : e.dia_inicio })),
    ...(transacoes ?? []).map(x => ({ tipo: 'transacao' as const, descricao: x.descricao, valor: Number(x.valor), data: x.data, mes: mesFinanceiro(x.data, salarios) })),
  ]
}
