import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { temHevy } from '@/lib/hevy'
import { carregarTreino } from '@/lib/treino-dados'
import { TelaTreino } from './tela'

export default async function Treino({ searchParams }: { searchParams: Promise<{ t?: string; ex?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const hoje = hojeSP().data
  const [dados, { data: pref }] = await Promise.all([carregarTreino(supabase, hoje).catch(() => null), supabase.from('preferencias').select('treino').maybeSingle()])
  return <TelaTreino key={`${q.t ?? ''}${q.ex ?? ''}`} hoje={hoje} dados={dados} hevy={temHevy()} abrir={q.t ?? null} exercicio={q.ex ?? null} pref={pref?.treino ?? {}} />
}
