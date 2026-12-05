import { supabaseServidor } from '@/lib/supabase/server'
import { carregarBase, type Tarefa } from '@/lib/agenda'
import { hojeSP } from '@/lib/linguagem'
import { TelaTarefas, type VisaoTarefas } from './tela'

export default async function PaginaTarefas({ searchParams }: { searchParams: Promise<{ v?: string; lista?: string }> }) {
  const p = await searchParams
  const visao = (['hoje', '7dias', 'semdata', 'concluidas'].includes(p.v ?? '') ? p.v : 'hoje') as VisaoTarefas
  const hoje = hojeSP().data
  const supabase = await supabaseServidor()
  const [{ listas }, { data: abertas }, { data: concluidas }] = await Promise.all([
    carregarBase(supabase),
    supabase.from('tarefas').select('*').is('concluida_em', null).order('data', { nullsFirst: false }).order('hora', { nullsFirst: true }),
    supabase.from('tarefas').select('*').not('concluida_em', 'is', null).order('concluida_em', { ascending: false }).limit(visao === 'concluidas' ? 200 : 30),
  ])
  return <TelaTarefas visao={visao} lista={p.lista ?? null} hoje={hoje} listas={listas} abertas={(abertas ?? []) as Tarefa[]} concluidas={(concluidas ?? []) as Tarefa[]} />
}
