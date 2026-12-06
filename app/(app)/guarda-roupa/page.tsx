import { supabaseServidor } from '@/lib/supabase/server'
import { hojeSP } from '@/lib/linguagem'
import { sugestaoDoDia } from '@/lib/guarda-roupa-dados'
import { TelaGuardaRoupa, type Dados } from './tela'

// Guarda-roupa: armário (com o look do dia), looks, calendário e números. As abas trocam no navegador.
export default async function GuardaRoupa({ searchParams }: { searchParams: Promise<{ aba?: string; revisar?: string; peca?: string }> }) {
  const q = await searchParams
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getClaims()
  const hoje = hojeSP().data
  const d = await sugestaoDoDia(supabase, data!.claims.sub, hoje)
  const dados: Dados = {
    hoje, pecas: d.pecas, looks: d.looks, usados: d.usados, clima: d.clima, ocasiao: d.ocasiao, motivo: d.motivo,
    abaInicial: (['looks', 'calendario', 'numeros'].includes(q.aba ?? '') ? q.aba : 'armario') as Dados['abaInicial'],
    revisar: Boolean(q.revisar), peca: q.peca ?? null,
  }
  return <TelaGuardaRoupa key={`${q.revisar ?? ''}${q.peca ?? ''}`} {...dados} />
}
