import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { temHevy } from '@/lib/hevy'
import { carregarTreino } from '@/lib/treino-dados'
import type { ExRot, ModeloEx, Rotina } from '@/lib/treino-plano'
import { TelaTreino } from './tela'

export default async function Treino({ searchParams }: { searchParams: Promise<{ t?: string; ex?: string; aba?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const hoje = hojeSP().data
  const [dados, { data: pref }, rot, peso, cat] = await Promise.all([
    carregarTreino(supabase, hoje).catch(() => null),
    supabase.from('preferencias').select('treino').maybeSingle(),
    supabase.from('hevy_rotinas').select('hevy_id, titulo, pasta, exercicios').order('titulo'),
    supabase.from('peso_corporal').select('id, data, kg').order('data'),
    supabase.from('hevy_exercicios').select('template_id, nome, musculo, equipamento').order('nome'),
  ])
  const rotinas: Rotina[] = (rot.data ?? []).map(r => ({ id: r.hevy_id, titulo: r.titulo, pasta: r.pasta, exercicios: (r.exercicios ?? []) as ExRot[] }))
  return <TelaTreino key={`${q.t ?? ''}${q.ex ?? ''}`} hoje={hoje} dados={dados} hevy={temHevy()} abrir={q.t ?? null} exercicio={q.ex ?? null} pref={pref?.treino ?? {}}
    rotinas={rotinas} peso={(peso.data ?? []).map(p => ({ id: p.id as string, data: p.data as string, kg: Number(p.kg) }))} catalogo={(cat.data ?? []) as ModeloEx[]} abaInicial={q.aba ?? null} />
}
